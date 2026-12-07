#!/usr/bin/env bash
set -e
mkdir -p src tests scripts sfdx .claude/commands .github/workflows .vscode
touch src/__init__.py tests/__init__.py scripts/__init__.py

# Write stdin to $1 only if it does not exist yet (never overwrite files edited since bootstrap).
w() { if [ -e "$1" ]; then echo "skip (exists): $1"; cat >/dev/null; else cat > "$1"; fi; }

w .gitignore <<'EOF'
.venv/
.env
__pycache__/
.pytest_cache/
.sfdx/
.sf/
EOF

w requirements.txt <<'EOF'
langchain
langchain-anthropic
langgraph
simple-salesforce
python-dotenv
pydantic
pytest
EOF

w .env.example <<'EOF'
ANTHROPIC_API_KEY=
LANGSMITH_TRACING=false
LANGSMITH_API_KEY=
EOF

w README.md <<'EOF'
# sf-agent-poc
POC: LangChain + LangGraph agents over Salesforce (sales and order process).
Setup: python -m venv .venv, activate, pip install -r requirements.txt, copy .env.example to .env.
Check: python -m scripts.check_env
Tests: pytest -q
EOF

w CLAUDE.md <<'EOF'
# Project rules
POC: LangChain + LangGraph agents on Salesforce (sales, orders). Python 3.11, simple-salesforce.

## How to work (always)
- Investigate first. Report findings before proposing changes.
- Show the plan and the diff. Do NOT edit files or run write commands until I approve.
- Never read, print or commit .env or any secret.
- Salesforce access is read-only. Any write (create, update, delete) must sit behind
  a LangGraph interrupt() approval node, and you must tell me before running it.
- Keep business rules in plain Python (src/rules.py, src/guards.py). The LLM explains, it does not decide.

## Git
- Never commit to main. Branch: feature/<name>. Commit prefixes: feat, fix, chore, docs, test.
- Open PRs with gh. Merge with --squash --delete-branch, only after I approve.

## Quality
- Add or update pytest tests for every rule or guard. Run pytest before proposing a commit.
- Technical, dense explanations. Cite file:line.
EOF

w .claude/commands/new-feature.md <<'EOF'
---
description: Start a feature branch from an up-to-date main
---
Start work on feature "$ARGUMENTS".
1. Show me the exact git commands (checkout main, pull, checkout -b feature/$ARGUMENTS). Wait for my OK.
2. After I approve, run them and confirm the current branch.
EOF

w .claude/commands/ship.md <<'EOF'
---
description: Commit, push and open a PR for the current branch
---
1. Run git status and git diff. Summarize the changes and show me the diff.
2. Run pytest and show the result.
3. Propose a commit message with a prefix (feat, fix, chore, docs, test). Wait for my OK.
4. After approval: commit, git push -u origin <branch>, then gh pr create --fill --base main.
5. Show me the PR link. Do not merge.
EOF

w .claude/commands/merge.md <<'EOF'
---
description: Review PR status and squash merge after approval
---
1. Run gh pr view and gh pr checks for the current branch. Report status and review comments.
2. Wait for my OK.
3. After approval: gh pr merge --squash --delete-branch, then git checkout main and git pull.
EOF

w .github/pull_request_template.md <<'EOF'
## What changed
## How I tested it
## Salesforce writes? (yes/no, and where the approval node is)
EOF

w .github/workflows/ci.yml <<'EOF'
name: ci
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.11"
      - run: pip install -r requirements.txt
      - run: pytest -q
EOF

w .vscode/settings.json <<'EOF'
{
  "python.defaultInterpreterPath": "${workspaceFolder}/.venv/bin/python",
  "python.testing.pytestEnabled": true,
  "python.testing.pytestArgs": ["tests"],
  "editor.formatOnSave": true,
  "files.exclude": { "**/__pycache__": true, ".pytest_cache": true }
}
EOF

w .vscode/extensions.json <<'EOF'
{
  "recommendations": [
    "anthropic.claude-code",
    "salesforce.salesforcedx-vscode",
    "ms-python.python",
    "github.vscode-pull-request-github",
    "eamodio.gitlens"
  ]
}
EOF

w .vscode/launch.json <<'EOF'
{
  "version": "0.2.0",
  "configurations": [
    { "name": "UC1 SOQL agent", "type": "debugpy", "request": "launch", "module": "src.uc1_soql_agent", "envFile": "${workspaceFolder}/.env" },
    { "name": "UC2 Account 360", "type": "debugpy", "request": "launch", "module": "src.uc2_account360", "envFile": "${workspaceFolder}/.env" },
    { "name": "UC3 Notes to CRM", "type": "debugpy", "request": "launch", "module": "src.uc3_notes_to_crm", "envFile": "${workspaceFolder}/.env" },
    { "name": "UC4 Order validation", "type": "debugpy", "request": "launch", "module": "src.uc4_order_validation", "envFile": "${workspaceFolder}/.env" }
  ]
}
EOF

w src/guards.py <<'EOF'
import re

SF_ID = re.compile(r"^[a-zA-Z0-9]{15,18}$")

def is_safe_select(q: str) -> bool:
    q = q.strip()
    return bool(re.match(r"(?i)^select\b", q)) and ";" not in q

def with_limit(q: str, default: int = 50) -> str:
    q = q.strip()
    return q if re.search(r"(?i)\blimit\s+\d+", q) else f"{q} LIMIT {default}"

def is_sf_id(value: str) -> bool:
    return bool(SF_ID.match(value or ""))
EOF

w src/rules.py <<'EOF'
AMOUNT_REVIEW_LIMIT = 50_000
HARD = {"NO_ITEMS", "INACTIVE_PRODUCT", "BAD_QTY_PRICE", "NO_BILLING"}

def find_issues(order: dict, items: list[dict]) -> list[tuple[str, str]]:
    issues = []
    if not items:
        issues.append(("NO_ITEMS", "Order has no line items"))
    for i in items:
        name = i["Product2"]["Name"]
        if not i["Product2"]["IsActive"]:
            issues.append(("INACTIVE_PRODUCT", f"Inactive product: {name}"))
        if i["Quantity"] <= 0 or i["UnitPrice"] <= 0:
            issues.append(("BAD_QTY_PRICE", f"Bad quantity or price: {name}"))
    if not order.get("BillingStreet"):
        issues.append(("NO_BILLING", "Missing billing address"))
    if (order.get("TotalAmount") or 0) > AMOUNT_REVIEW_LIMIT:
        issues.append(("OVER_LIMIT", "Amount above review limit"))
    return issues

def decide(issues: list[tuple[str, str]]) -> str:
    codes = {c for c, _ in issues}
    if codes & HARD:
        return "reject"
    return "review" if codes else "approve"
EOF

w tests/test_guards.py <<'EOF'
from src.guards import is_safe_select, with_limit, is_sf_id

def test_select_ok():
    assert is_safe_select("SELECT Id FROM Account")

def test_blocks_dml_and_multi():
    assert not is_safe_select("DELETE FROM Account")
    assert not is_safe_select("SELECT Id FROM Account; SELECT Id FROM Contact")

def test_limit_added():
    assert with_limit("SELECT Id FROM Account").endswith("LIMIT 50")
    assert with_limit("SELECT Id FROM Account LIMIT 5").endswith("LIMIT 5")

def test_sf_id():
    assert is_sf_id("001000000000001AAA")
    assert not is_sf_id("x' OR Name != '")
EOF

w tests/test_rules.py <<'EOF'
from src.rules import find_issues, decide

ITEM = {"Product2": {"Name": "Widget", "IsActive": True}, "Quantity": 2, "UnitPrice": 10}
ORDER = {"BillingStreet": "1 Main St", "TotalAmount": 20}

def test_clean_order_approved():
    assert decide(find_issues(ORDER, [ITEM])) == "approve"

def test_inactive_product_rejected():
    bad = {**ITEM, "Product2": {"Name": "Old", "IsActive": False}}
    assert decide(find_issues(ORDER, [bad])) == "reject"

def test_large_amount_goes_to_review():
    assert decide(find_issues({**ORDER, "TotalAmount": 60_000}, [ITEM])) == "review"
EOF

w scripts/check_env.py <<'EOF'
import os, sys
from dotenv import load_dotenv

load_dotenv()
need = ["ANTHROPIC_API_KEY"]
missing = [k for k in need if not os.getenv(k)]
if missing:
    sys.exit(f"Missing in .env: {missing}")

from src.sf_client import get_sf
sf = get_sf()
print("Salesforce OK. Accounts:", sf.query("SELECT COUNT() FROM Account")["totalSize"])
EOF

w scripts/seed_sample_data.py <<'EOF'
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
EOF

echo "Done. Next: python -m venv .venv, activate it, pip install -r requirements.txt, cp .env.example .env"