"""DELETES from Salesforce: only the records created by scripts/seed_pipeline_data.py.

Matches on the seed markers (names starting 'SR ', contact and lead emails at sr-seed.example.com), never on
anything broader. Deletes children first (Salesforce refuses to delete Accounts that still have won deals).

Run:  python -m scripts.cleanup_pipeline_data   (counts the records, asks you to type 'yes')
Importing this module does nothing.
"""
import sys

from src.sf_client import get_sf

# (object, SOQL WHERE). Order matters: children before Accounts.
TARGETS = [
    ("Task", "Subject LIKE 'SR %'"),
    ("Opportunity", "Name LIKE 'SR %' AND Account.Name LIKE 'SR %'"),
    ("Contact", "Email LIKE '%@sr-seed.example.com' AND Account.Name LIKE 'SR %'"),
    ("Lead", "Email LIKE '%@sr-seed.example.com' AND Company LIKE 'SR %'"),
    # Description is long text and cannot be filtered in SOQL, so Accounts are matched by name only.
    ("Account", "Name LIKE 'SR %'"),
]


def select_ids(sf, obj: str, where: str) -> list[str]:
    return [r["Id"] for r in sf.query_all(f"SELECT Id FROM {obj} WHERE {where}")["records"]]


def main(ask=input) -> None:
    sf = get_sf()
    found = {obj: select_ids(sf, obj, where) for obj, where in TARGETS}
    total = sum(len(v) for v in found.values())
    summary = ", ".join(f"{len(v)} {k}" for k, v in found.items())
    if total == 0:
        print("Nothing to delete.")
        return
    if ask(f"This DELETES {total} records ({summary}) in {sf.sf_instance}. Type 'yes' to continue: ").strip() != "yes":
        raise SystemExit("aborted: nothing deleted")
    for obj, _ in TARGETS:
        ids = found[obj]
        if ids:
            results = getattr(sf.bulk, obj).delete([{"Id": i} for i in ids])
            bad = [r for r in results if not r.get("success")]
            if bad:
                raise SystemExit(f"{obj}: {len(bad)} of {len(ids)} failed, first error: {bad[0].get('errors')}")
    print(f"Deleted {total} records.")


if __name__ == "__main__":
    sys.exit(main())
