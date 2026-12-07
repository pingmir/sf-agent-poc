"""WRITES to Salesforce. All records are prefixed 'POC'.

Run:  python -m scripts.seed_sample_data   (asks you to type 'yes' before anything is created)
Importing this module does nothing.
"""
import datetime as dt
import sys

from src.sf_client import get_sf

PLAN = "35 records (5 accounts, 10 contacts, 3 products, 3 pricebook entries, 8 opportunities, 3 orders, 3 order items)"


def main(ask=input) -> None:
    sf = get_sf()
    prompt = f"This CREATES {PLAN} in {sf.sf_instance}. Type 'yes' to continue: "
    if ask(prompt).strip() != "yes":
        raise SystemExit("aborted: nothing written")

    today = dt.date.today()
    std = sf.query("SELECT Id FROM Pricebook2 WHERE IsStandard = true LIMIT 1")["records"][0]["Id"]

    accts = []
    for n in ["Acme", "Globex", "Initech", "Umbrella", "Hooli"]:
        a = sf.Account.create({"Name": f"POC {n}", "Industry": "Technology", "BillingStreet": "1 Main St"})["id"]
        accts.append(a)
        for j in (1, 2):
            sf.Contact.create({"AccountId": a, "LastName": f"{n}Contact{j}", "Email": f"c{j}@{n.lower()}.example.com"})

    entries = []
    for name, price in [("POC Widget", 100), ("POC Gadget", 250), ("POC Service", 1200)]:
        pid = sf.Product2.create({"Name": name, "IsActive": True})["id"]
        e = sf.PricebookEntry.create({"Pricebook2Id": std, "Product2Id": pid, "UnitPrice": price, "IsActive": True})["id"]
        entries.append((e, price))

    stages = ["Prospecting", "Qualification", "Proposal/Price Quote", "Negotiation/Review"]
    for i in range(8):
        sf.Opportunity.create({
            "Name": f"POC Deal {i+1}", "AccountId": accts[i % 5], "StageName": stages[i % 4],
            "CloseDate": str(today + dt.timedelta(days=10 * (i + 1))), "Amount": 20000 * (i + 1),
        })

    for i in range(3):
        o = sf.Order.create({"AccountId": accts[i], "EffectiveDate": str(today), "Status": "Draft", "Pricebook2Id": std})["id"]
        e, price = entries[i]
        sf.OrderItem.create({"OrderId": o, "PricebookEntryId": e, "Quantity": 10, "UnitPrice": price})

    print("Seeded POC data")


if __name__ == "__main__":
    sys.exit(main())
