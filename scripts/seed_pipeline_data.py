"""WRITES to Salesforce. Creates ~600 records so the Sales Rocket console has a realistic pipeline.

  100 Accounts, 200 Contacts, 60 Leads, 150 Opportunities (every stage, open and closed), 100 Tasks.

Every record is marked so scripts/cleanup_pipeline_data.py can remove exactly these: Account, Opportunity and
Task names, Lead Company and Contact emails all carry the 'SR ' prefix or the 'sr-seed.example.com' domain.
Owner = the user logged in with the sf CLI. Use the same user you sign in with in the app, or set PIPELINE_SCOPE=all.

Run:  python -m scripts.seed_pipeline_data            (shows the plan, asks you to type 'yes')
      python -m scripts.seed_pipeline_data --dry-run  (prints the plan only, never connects)
Importing this module does nothing.
"""
import datetime as dt
import random
import sys

from src.sf_client import get_sf

PREFIX = "SR "
EMAIL_DOMAIN = "sr-seed.example.com"

N_ACCOUNTS, CONTACTS_PER_ACCOUNT, N_LEADS, N_OPPS, N_TASKS = 100, 2, 60, 150, 100

OPEN_STAGES = ["Prospecting", "Qualification", "Needs Analysis", "Value Proposition",
               "Id. Decision Makers", "Perception Analysis", "Proposal/Price Quote", "Negotiation/Review"]
CLOSED_STAGES = ["Closed Won", "Closed Lost"]
# Weighted toward the middle of the funnel, with a visible closed tail.
STAGE_WEIGHTS = [10, 12, 10, 8, 7, 6, 12, 9, 9, 7]
LEAD_STATUSES = ["Open - Not Contacted", "Working - Contacted", "Closed - Not Converted"]
RATINGS = ["Hot", "Warm", "Cold"]
LEAD_SOURCES = ["Web", "Phone Inquiry", "Partner Referral", "Purchased List", "Other"]
INDUSTRIES = ["Technology", "Finance", "Healthcare", "Retail", "Manufacturing", "Energy", "Education",
              "Media", "Transportation", "Telecommunications"]
TITLES = ["VP Operations", "Procurement Lead", "IT Director", "Head of RevOps", "Finance Controller",
          "VP Engineering", "Director of Sales", "COO"]
FIRST = ["Ava", "Liam", "Noah", "Mia", "Zoe", "Ethan", "Priya", "Marcus", "Elena", "Tom", "Sara", "Omar",
         "Yuki", "Lena", "Diego", "Nora", "Ravi", "Hana", "Leo", "Maya"]
LAST = ["Nair", "Bell", "Rostova", "Vance", "Chen", "Okafor", "Silva", "Novak", "Haddad", "Kim", "Reyes",
        "Singh", "Larsen", "Moreau", "Tanaka", "Adler", "Costa", "Ibrahim", "Petrov", "Quinn"]
WORD_A = ["Apex", "Vanguard", "Northstar", "Summit", "Harbor", "Cobalt", "Ember", "Lumen", "Orbit", "Quartz",
          "Nimbus", "Atlas", "Zenith", "Pioneer", "Meridian", "Falcon", "Granite", "Helix", "Indigo", "Juniper"]
WORD_B = ["Systems", "Logistics", "Retail", "Health", "Energy", "Labs", "Dynamics", "Capital", "Foods", "Networks"]
TASK_SUBJECTS = ["Follow up on proposal", "Send pricing sheet", "Schedule security review", "Confirm budget owner",
                 "Share case study", "Prepare renewal quote", "Book executive sponsor call", "Collect PO details"]
SUMMARY = (f"{N_ACCOUNTS} accounts, {N_ACCOUNTS * CONTACTS_PER_ACCOUNT} contacts, {N_LEADS} leads, "
           f"{N_OPPS} opportunities, {N_TASKS} tasks")


def build_plan(seed: int = 7, today: dt.date | None = None) -> dict:
    """Pure: the full record set as plain dicts. Children refer to parents by list index, not by Id."""
    rnd = random.Random(seed)
    today = today or dt.date.today()
    day = lambda n: (today + dt.timedelta(days=n)).isoformat()  # noqa: E731

    pairs = [(a, b) for a in WORD_A for b in WORD_B]
    rnd.shuffle(pairs)
    names = [f"{PREFIX}{a} {b}" for a, b in pairs]  # 200 unique names; first 100 for accounts, next 60 for leads

    accounts = [
        {"Name": names[i], "Industry": INDUSTRIES[i % len(INDUSTRIES)], "AnnualRevenue": rnd.randrange(1, 200) * 1_000_000,
         "BillingCity": rnd.choice(["Toronto", "Chicago", "Austin", "Boston", "Seattle", "Denver"]),
         "Description": "Seeded by scripts/seed_pipeline_data.py"}
        for i in range(N_ACCOUNTS)
    ]

    contacts = []
    for i in range(N_ACCOUNTS):
        for j in range(CONTACTS_PER_ACCOUNT):
            first, last = rnd.choice(FIRST), rnd.choice(LAST)
            contacts.append({
                "account": i, "FirstName": first, "LastName": last, "Title": rnd.choice(TITLES),
                "Email": f"{first}.{last}.{i}-{j}@{EMAIL_DOMAIN}".lower(),
            })

    leads = []
    for k in range(N_LEADS):
        first, last = rnd.choice(FIRST), rnd.choice(LAST)
        leads.append({
            "FirstName": first, "LastName": last, "Company": names[N_ACCOUNTS + k], "Title": rnd.choice(TITLES),
            "Status": rnd.choices(LEAD_STATUSES, weights=[5, 4, 1])[0], "Rating": rnd.choice(RATINGS),
            "LeadSource": rnd.choice(LEAD_SOURCES), "Email": f"{first}.{last}.l{k}@{EMAIL_DOMAIN}".lower(),
        })

    stages = OPEN_STAGES + CLOSED_STAGES
    # Guarantee every stage appears at least once, then fill by weight.
    picks = stages + rnd.choices(stages, weights=STAGE_WEIGHTS, k=N_OPPS - len(stages))
    rnd.shuffle(picks)
    opps = []
    for n, stage in enumerate(picks):
        closed = stage in CLOSED_STAGES
        opps.append({
            "account": n % N_ACCOUNTS, "Name": f"{PREFIX}Deal {n + 1:03d} {rnd.choice(['Platform', 'Renewal', 'Expansion', 'Pilot'])}",
            "StageName": stage, "Amount": rnd.randrange(5, 251) * 1000,
            "CloseDate": day(-rnd.randrange(5, 120) if closed else rnd.randrange(5, 150)),
            "Description": "Seeded by scripts/seed_pipeline_data.py",
        })

    open_idx = [i for i, o in enumerate(opps) if o["StageName"] in OPEN_STAGES]
    tasks = []
    for t in range(N_TASKS):
        tasks.append({
            "opportunity": rnd.choice(open_idx), "Subject": f"{PREFIX}{rnd.choice(TASK_SUBJECTS)}",
            "Status": rnd.choice(["Not Started", "In Progress"]), "Priority": rnd.choice(["High", "Normal", "Low"]),
            "ActivityDate": day(rnd.randrange(0, 21)),
        })
    return {"accounts": accounts, "contacts": contacts, "leads": leads, "opportunities": opps, "tasks": tasks}


def _ids(results, what):
    bad = [r for r in results if not r.get("success")]
    if bad:
        raise SystemExit(f"{what}: {len(bad)} of {len(results)} failed, first error: {bad[0].get('errors')}. "
                         "Run scripts.cleanup_pipeline_data to remove what was created.")
    return [r["id"] for r in results]


def main(ask=input, argv=None) -> None:
    argv = sys.argv[1:] if argv is None else argv
    plan = build_plan()
    if "--dry-run" in argv:
        print(f"Plan (nothing is connected or written): {SUMMARY}")
        print("Stages:", {s: sum(o['StageName'] == s for o in plan['opportunities']) for s in OPEN_STAGES + CLOSED_STAGES})
        return
    sf = get_sf()
    if ask(f"This CREATES {SUMMARY} in {sf.sf_instance}. Type 'yes' to continue: ").strip() != "yes":
        raise SystemExit("aborted: nothing written")

    acct_ids = _ids(sf.bulk.Account.insert(plan["accounts"]), "Accounts")
    contact_rows = [{**{k: v for k, v in c.items() if k != "account"}, "AccountId": acct_ids[c["account"]]}
                    for c in plan["contacts"]]
    _ids(sf.bulk.Contact.insert(contact_rows), "Contacts")
    _ids(sf.bulk.Lead.insert(plan["leads"]), "Leads")
    opp_rows = [{**{k: v for k, v in o.items() if k != "account"}, "AccountId": acct_ids[o["account"]]}
                for o in plan["opportunities"]]
    opp_ids = _ids(sf.bulk.Opportunity.insert(opp_rows), "Opportunities")
    task_rows = [{**{k: v for k, v in t.items() if k != "opportunity"}, "WhatId": opp_ids[t["opportunity"]]}
                 for t in plan["tasks"]]
    _ids(sf.bulk.Task.insert(task_rows), "Tasks")
    print(f"Seeded {SUMMARY}. Remove with: python -m scripts.cleanup_pipeline_data")


if __name__ == "__main__":
    sys.exit(main())
