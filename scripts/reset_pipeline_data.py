"""WRITES to Salesforce. Puts the seeded pipeline back to its starting point, in place.

The starting point is scripts/seed_pipeline_data.build_plan(), with dates re-based to today. The reset
  * restores seeded records that still exist (stage, amount, close date, status, rating, parent ...), keeping their Ids,
  * recreates seeded records that were deleted,
  * deletes what testing added under the seeded data: Quotes, Orders, extra Opportunities, Contacts and Accounts,
    converted Leads, and every 'SR ' Task (Tasks have no unique key, so they are recreated).

Rule: anything carrying the seed marker ('SR ' names, @sr-seed.example.com emails) that is not in the plan is removed.
Not touched: records without the marker. Activated Orders cannot be deleted: the reset stops before changing
anything and tells you how many to deactivate first.

Run:  python -m scripts.reset_pipeline_data --dry-run   (read-only: shows what it would do)
      python -m scripts.reset_pipeline_data             (shows the same summary, asks you to type 'yes')
Importing this module does nothing.
"""
import sys

from scripts.seed_pipeline_data import _ids, build_plan
from src.sf_client import get_sf, get_sf_readonly

SR = "'SR %'"
# plan section -> (SObject, key field, fields compared and restored)
SECTIONS = {
    "accounts": ("Account", "Name", ["Industry", "AnnualRevenue", "BillingCity", "Description"]),
    "contacts": ("Contact", "Email", ["FirstName", "LastName", "Title"]),
    "leads": ("Lead", "Email", ["FirstName", "LastName", "Company", "Title", "Status", "Rating", "LeadSource"]),
    "opportunities": ("Opportunity", "Name", ["StageName", "Amount", "CloseDate", "Description"]),
}
DELETE_ORDER = ["Task", "Order", "Quote", "Opportunity", "Contact", "Lead", "Account"]


def queries() -> dict[str, str]:
    return {
        "accounts": f"SELECT Id, Name, {', '.join(SECTIONS['accounts'][2])} FROM Account WHERE Name LIKE {SR}",
        "contacts": f"SELECT Id, Email, AccountId, {', '.join(SECTIONS['contacts'][2])} FROM Contact WHERE Account.Name LIKE {SR}",
        "leads": f"SELECT Id, Email, IsConverted, {', '.join(SECTIONS['leads'][2])} FROM Lead WHERE Company LIKE {SR}",
        "opportunities": f"SELECT Id, Name, AccountId, {', '.join(SECTIONS['opportunities'][2])} FROM Opportunity WHERE Account.Name LIKE {SR}",
        "tasks": f"SELECT Id FROM Task WHERE Subject LIKE {SR}",
        "quotes": f"SELECT Id FROM Quote WHERE Account.Name LIKE {SR}",  # fails if Quotes are not enabled
        "orders": f"SELECT Id, Status FROM Order WHERE Account.Name LIKE {SR}",
    }


def _norm(v):
    if v is None:
        return ""
    if isinstance(v, (int, float)):
        return float(v)
    return str(v)


def _changed(plan_row: dict, current: dict, fields: list[str]) -> dict:
    return {f: plan_row[f] for f in fields if f in plan_row and _norm(plan_row[f]) != _norm(current.get(f))}


def diff(plan: dict, existing: dict) -> dict:
    """Pure. Compares the plan with the org's marked records and returns what to update, insert and delete."""
    out = {"update": {s: [] for s in SECTIONS}, "insert": {s: [] for s in SECTIONS}, "delete": {o: [] for o in DELETE_ORDER}}
    kept: dict[str, dict[str, dict]] = {}

    for section, (obj, key, fields) in SECTIONS.items():
        by_key: dict[str, dict] = {}
        for row in existing.get(section, []):
            if row.get("IsConverted"):  # a converted lead cannot be edited: replace it
                out["delete"][obj].append(row["Id"])
            elif row[key] in by_key:  # duplicate of a kept record
                out["delete"][obj].append(row["Id"])
            else:
                by_key[row[key]] = row
        kept[section] = by_key

    acct_id = {name: r["Id"] for name, r in kept["accounts"].items()}
    plan_keys = {s: {r[SECTIONS[s][1]] for r in plan[s]} for s in SECTIONS}

    for section, (obj, key, fields) in SECTIONS.items():
        for k, row in kept[section].items():  # marked records that are not in the plan
            if k not in plan_keys[section]:
                out["delete"][obj].append(row["Id"])
        for i, prow in enumerate(plan[section]):
            current = kept[section].get(prow[key])
            parent = acct_id.get(plan["accounts"][prow["account"]]["Name"]) if "account" in prow else None
            needs_parent = section in ("contacts", "opportunities")
            if needs_parent and parent is None:  # its Account is missing: recreate both
                if current:
                    out["delete"][obj].append(current["Id"])
                out["insert"][section].append(i)
            elif current is None:
                out["insert"][section].append(i)
            else:
                changes = _changed(prow, current, fields)
                if needs_parent and current.get("AccountId") != parent:
                    changes["AccountId"] = parent
                if changes:
                    out["update"][section].append({"Id": current["Id"], **changes})

    out["delete"]["Task"] += [r["Id"] for r in existing.get("tasks", [])]
    out["delete"]["Quote"] += [r["Id"] for r in existing.get("quotes", [])]
    out["delete"]["Order"] += [r["Id"] for r in existing.get("orders", []) if r.get("Status") == "Draft"]
    out["blocked_orders"] = sum(1 for r in existing.get("orders", []) if r.get("Status") != "Draft")
    # Deleting an Account removes its children; do not delete them twice.
    for o in DELETE_ORDER:
        out["delete"][o] = list(dict.fromkeys(out["delete"][o]))
    return out


def _fetch(reader, soql: str) -> list[dict]:
    res = reader.query(soql)
    if not res.get("done", True):
        raise SystemExit("A query returned more than one page of records; refusing to continue.")
    return res["records"]


def read_existing(reader) -> dict:
    existing = {}
    for name, soql in queries().items():
        try:
            existing[name] = _fetch(reader, soql)
        except SystemExit:
            raise
        except Exception as e:  # noqa: BLE001  Quote/Order are optional objects
            if name in ("quotes", "orders"):
                print(f"(skipping {name}: {type(e).__name__}; the object may not be enabled)")
                existing[name] = []
            else:
                raise
    return existing


def summarize(d: dict, n_tasks: int) -> str:
    def fmt(m):
        return ", ".join(f"{len(v)} {k}" for k, v in m.items() if v) or "nothing"
    return (f"restore: {fmt(d['update'])}\n  recreate: {fmt(d['insert'])} (+ {n_tasks} tasks)\n"
            f"  delete: {fmt(d['delete'])}")


def _rows(plan: dict, section: str, idxs: list[int], acct_ids: dict[str, str]) -> list[dict]:
    rows = []
    for i in idxs:
        row = plan[section][i]
        out = {k: v for k, v in row.items() if k != "account"}
        if "account" in row:
            out["AccountId"] = acct_ids[plan["accounts"][row["account"]]["Name"]]
        rows.append(out)
    return rows


def main(ask=input, argv=None) -> None:
    argv = sys.argv[1:] if argv is None else argv
    dry = "--dry-run" in argv
    plan = build_plan()
    sf = None if dry else get_sf()
    d = diff(plan, read_existing(get_sf_readonly() if dry else sf))
    if d["blocked_orders"]:
        raise SystemExit(f"{d['blocked_orders']} activated Order(s) under the seeded accounts cannot be deleted. "
                         "Deactivate or delete them in Salesforce, then run the reset again. Nothing was changed.")
    print("Reset plan:\n  " + summarize(d, len(plan["tasks"])))
    if dry:
        print("(dry run: nothing was written)")
        return
    if ask(f"This CHANGES and DELETES records in {sf.sf_instance}. Type 'yes' to continue: ").strip() != "yes":
        raise SystemExit("aborted: nothing written")

    for obj in DELETE_ORDER:  # 1. delete what testing added, children first
        ids = d["delete"][obj]
        if ids:
            res = getattr(sf.bulk, obj).delete([{"Id": i} for i in ids])
            bad = [r for r in res if not r.get("success")]
            if bad:
                raise SystemExit(f"Deleting {obj}: {len(bad)} of {len(ids)} failed, first error: {bad[0].get('errors')}")

    for section, (obj, _, _) in SECTIONS.items():  # 2. restore in place
        if d["update"][section]:
            res = getattr(sf.bulk, obj).update(d["update"][section])
            bad = [r for r in res if not r.get("success")]
            if bad:
                raise SystemExit(f"Updating {obj}: {len(bad)} of {len(res)} failed, first error: {bad[0].get('errors')}")

    # 3. recreate missing records, accounts first so children can point at them
    if d["insert"]["accounts"]:
        _ids(sf.bulk.Account.insert(_rows(plan, "accounts", d["insert"]["accounts"], {})), "Creating Accounts")
    acct_ids = {r["Name"]: r["Id"] for r in _fetch(sf, queries()["accounts"])}
    for section, obj in (("contacts", "Contact"), ("leads", "Lead"), ("opportunities", "Opportunity")):
        if d["insert"][section]:
            _ids(getattr(sf.bulk, obj).insert(_rows(plan, section, d["insert"][section], acct_ids)), f"Creating {obj}s")

    # 4. recreate every task against the (now correct) opportunities
    opp = {r["Name"]: r["Id"] for r in _fetch(sf, queries()["opportunities"])}
    task_rows = [{**{k: v for k, v in t.items() if k != "opportunity"},
                  "WhatId": opp[plan["opportunities"][t["opportunity"]]["Name"]]} for t in plan["tasks"]]
    _ids(sf.bulk.Task.insert(task_rows), "Creating Tasks")
    print("Reset complete: the seeded pipeline is back to its starting point.")


if __name__ == "__main__":
    sys.exit(main())
