# bootstrap.ps1 - run from the project folder
$ErrorActionPreference = "Stop"
$utf8 = New-Object System.Text.UTF8Encoding $false

function W($path, $text) {
  $full = Join-Path (Get-Location) $path
  $dir = Split-Path $full
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  if (Test-Path $full) { Write-Host "skip (exists): $path"; return }
  [System.IO.File]::WriteAllText($full, $text, $utf8)
}

foreach ($d in "src","tests","scripts","sfdx",".claude\commands",".github\workflows",".vscode") {
  New-Item -ItemType Directory -Force $d | Out-Null
}
W "src\__init__.py" ""
W "tests\__init__.py" ""
W "scripts\__init__.py" ""

W ".gitignore" @'
.venv/
.env
__pycache__/
.pytest_cache/
.sfdx/
.sf/
.env.*
!.env.example
'@

W "requirements.txt" @'
langchain
langchain-anthropic
langgraph
simple-salesforce
python-dotenv
pydantic
pytest
'@

W ".env.example" @'
ANTHROPIC_API_KEY=
LANGSMITH_TRACING=false
LANGSMITH_API_KEY=
'@

W "README.md" @'
# sf-agent-poc
LangChain + LangGraph agents over Salesforce (sales and order process).

## Use cases
Each use case below shows the integration, data flow, inputs and outputs, concepts and learnings.

| # | Use case | Goal | Image |
|---|---|---|---|
| 1 | Natural language to SOQL | Let a rep ask a question about Salesforce in plain English, without knowing SOQL. | [uc1-natural-language-to-soql.png](docs/images/uc1-natural-language-to-soql.png) |
| 2 | Account 360 summary | Give a rep one page of context about an account before a call. | [uc2-account-360.png](docs/images/uc2-account-360.png) |
| 3 | Call notes to CRM update | Turn call notes into CRM updates, with a person deciding before anything is written. | [uc3-notes-to-crm.png](docs/images/uc3-notes-to-crm.png) |
| 4 | Order validation | Check an order against business rules before it moves forward. | [uc4-order-validation.png](docs/images/uc4-order-validation.png) |

## Visual guides
One page per use case: integration, data flow, concepts, learnings and how to test.

- [Architecture overview](docs/images/architecture-overview.png): layers and components shared by all use cases.
- [UC1 Natural language to SOQL](docs/images/uc1-natural-language-to-soql.png): read-only, guarded SOQL.
- [UC2 Account 360](docs/images/uc2-account-360.png): multi-tool agent, Id validation.
- [UC3 Call notes to CRM](docs/images/uc3-notes-to-crm.png): LangGraph, writes only after approval.
- [UC4 Order validation](docs/images/uc4-order-validation.png): rules in Python, LLM only explains.

Text diagrams: [docs/use-cases.md](docs/use-cases.md)

![Architecture overview: layers and components shared by all use cases](docs/images/architecture-overview.png)

## Setup
Setup: python -m venv .venv, install requirements, copy .env.example to .env.
Check: python -m scripts.check_env
Tests: pytest -q
'@

W "CLAUDE.md" @'
# Project rules
LangChain + LangGraph agents on Salesforce (sales, orders). Python 3.14, simple-salesforce.
Salesforce auth is the sf CLI OAuth login (`sf org login web --alias dev-org`); no SF_* credentials in .env.
Read paths use `get_sf_readonly()`; the write-capable `get_sf()` is only for a write node behind an approval.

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
- Visual docs: docs/images/. Update the images when a use case changes.
## UI (ui/, Next.js 16, Sales Rocket)
- Demo Mode is the default (`NEXT_PUBLIC_DEMO_MODE` != "false", see `ui/src/lib/config.ts`): typed fixtures in `ui/src/lib/mock-data.ts`, no network, no Salesforce, no LLM calls.
- Business rules (order gates, file limits, record validation) live in `ui/src/lib/*.ts` as pure functions with vitest tests. Components only render.
- UI state lives in `ui/src/store/useWorkspaceStore.ts` (Zustand). Never read or commit `ui/.env.local`.
- Live mode (`NEXT_PUBLIC_DEMO_MODE=false`): server-only Salesforce REST client in `ui/src/lib/salesforce/`. Reads go through `createReadonlyClient()`; the only writes are `uploadContentVersion()`, `createSalesforceRecord()` (Quick Create) and `callOrderCommand()` (Apex REST order step). Each needs `confirmed === true` (the user's click); the two new ones also need an `Idempotency-Key` header. `ui/src/lib/salesforce/write-sites.test.ts` enforces this.
- Verify before proposing a commit: `pnpm --dir ui exec tsc --noEmit && pnpm --dir ui lint && pnpm --dir ui test && pnpm --dir ui build`.
'@

W ".claude\commands\new-feature.md" @'
---
description: Start a feature branch from an up-to-date main
---
Start work on feature "$ARGUMENTS".
1. Show me the exact git commands (checkout main, pull, checkout -b feature/$ARGUMENTS). Wait for my OK.
2. After I approve, run them and confirm the current branch.
'@

W ".claude\commands\ship.md" @'
---
description: Commit, push and open a PR for the current branch
---
1. Run git status and git diff. Summarize the changes and show me the diff.
2. Run pytest and show the result.
3. Propose a commit message with a prefix (feat, fix, chore, docs, test). Wait for my OK.
4. After approval: commit, git push -u origin <branch>, then gh pr create --fill --base main.
5. Show me the PR link. Do not merge.
'@

W ".claude\commands\merge.md" @'
---
description: Review PR status and squash merge after approval
---
1. Run gh pr view and gh pr checks for the current branch. Report status and review comments.
2. Wait for my OK.
3. After approval: gh pr merge --squash --delete-branch, then git checkout main and git pull.
'@

W ".github\pull_request_template.md" @'
## What changed
## How I tested it
## Salesforce writes? (yes/no, and where the approval node is)
'@

W ".github\workflows\ci.yml" @'
name: ci
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.14"
      - run: pip install -r requirements.txt
      - run: pytest -q
'@

W ".vscode\settings.json" @'
{
  "python.defaultInterpreterPath": "${workspaceFolder}\\.venv\\Scripts\\python.exe",
  "python.testing.pytestEnabled": true,
  "python.testing.pytestArgs": ["tests"],
  "editor.formatOnSave": true,
  "files.exclude": { "**/__pycache__": true, ".pytest_cache": true }
}
'@

W ".vscode\extensions.json" @'
{
  "recommendations": [
    "anthropic.claude-code",
    "salesforce.salesforcedx-vscode",
    "ms-python.python",
    "github.vscode-pull-request-github",
    "eamodio.gitlens"
  ]
}
'@

W ".vscode\launch.json" @'
{
  "version": "0.2.0",
  "configurations": [
    { "name": "UC1 SOQL agent", "type": "debugpy", "request": "launch", "module": "src.uc1_soql_agent", "envFile": "${workspaceFolder}/.env" },
    { "name": "UC2 Account 360", "type": "debugpy", "request": "launch", "module": "src.uc2_account360", "envFile": "${workspaceFolder}/.env" },
    { "name": "UC3 Notes to CRM", "type": "debugpy", "request": "launch", "module": "src.uc3_notes_to_crm", "envFile": "${workspaceFolder}/.env" },
    { "name": "UC4 Order validation", "type": "debugpy", "request": "launch", "module": "src.uc4_order_validation", "envFile": "${workspaceFolder}/.env" }
  ]
}
'@

W "src\guards.py" @'
import re

SF_ID = re.compile(r"^[a-zA-Z0-9]{15,18}$")

MAX_LIMIT = 2000  # Salesforce returns at most 2000 records per query batch

_LITERAL = re.compile(r"'(?:\\.|[^'\\])*'")
_LOCKING = re.compile(r"(?i)\bfor\s+(update|view|reference)\b")
_LIMIT = re.compile(r"(?i)\blimit\s+(\d+)")


def _mask(q: str) -> str:
    """Blank out string literals (same length) so keywords inside them are ignored."""
    return _LITERAL.sub(lambda m: "'" + "_" * (len(m.group()) - 2) + "'", q)


def is_safe_select(q: str) -> bool:
    q = q.strip()
    return (
        bool(re.match(r"(?i)^select\b", q))
        and ";" not in q
        and not _LOCKING.search(_mask(q))  # FOR UPDATE locks rows; FOR VIEW/REFERENCE touch tracking
    )


def with_limit(q: str, default: int = 50) -> str:
    """Add LIMIT <default> if the outer query has none; clamp an existing one to MAX_LIMIT."""
    q = q.strip()
    masked = _mask(q)
    for m in _LIMIT.finditer(masked):
        if masked[: m.start()].count("(") == masked[: m.start()].count(")"):  # outer query only
            if int(m.group(1)) <= MAX_LIMIT:
                return q
            return q[: m.start(1)] + str(MAX_LIMIT) + q[m.end(1):]
    return f"{q} LIMIT {default}"


def is_sf_id(value: str) -> bool:
    return bool(SF_ID.fullmatch(value or ""))


def sentence_count(text: str) -> int:
    parts = re.split(r"(?<=[.!?])\s+", (text or "").strip())
    return len([p for p in parts if p])
'@

W "src\rules.py" @'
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

MAX_TEXT = 255

def proposal_errors(p: dict, allowed_stages: set[str]) -> list[str]:
    errs = []
    if p.get("stage") is not None and p["stage"] not in allowed_stages:
        errs.append(f"Unknown stage: {p['stage']}")
    if p.get("amount") is not None and p["amount"] <= 0:
        errs.append("Amount must be positive")
    if len(p.get("next_step") or "") > MAX_TEXT:
        errs.append("Next step too long")
    subject = (p.get("task_subject") or "").strip()
    if not subject:
        errs.append("Task subject required")
    elif len(subject) > MAX_TEXT:
        errs.append("Task subject too long")
    return errs
'@

W "tests\test_guards.py" @'
import pytest

from src.guards import MAX_LIMIT, is_safe_select, with_limit, is_sf_id, sentence_count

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

def test_sf_id_rejects_trailing_newline_and_whitespace():
    assert not is_sf_id("001000000000001AAA\n")
    assert not is_sf_id(" 001000000000001AAA")
    assert not is_sf_id("")
    assert not is_sf_id(None)

def test_sentence_count():
    assert sentence_count("") == 0
    assert sentence_count(None) == 0
    assert sentence_count("One sentence.") == 1
    assert sentence_count("First. Second!") == 2
    assert sentence_count("One. Two? Three.") == 3
    assert sentence_count("Total $54,000.50 exceeds the limit.") == 1


@pytest.mark.parametrize("q", [
    "SELECT Id FROM Account FOR UPDATE",
    "select id from account for update",
    "SELECT Id FROM Account\nFOR   VIEW",
    "SELECT Id FROM Account LIMIT 5 FOR REFERENCE",
    "SELECT Id FROM Account FOR UPDATE ALL ROWS",
])
def test_blocks_locking_and_tracking_clauses(q):
    assert not is_safe_select(q)


def test_for_keyword_inside_string_literal_is_allowed():
    assert is_safe_select("SELECT Id FROM Account WHERE Name = 'wait for update'")
    assert is_safe_select("SELECT Id FROM Account WHERE Name = 'O\\'Brien for view'")


def test_limit_is_clamped_to_max():
    assert with_limit("SELECT Id FROM Account LIMIT 100000") == f"SELECT Id FROM Account LIMIT {MAX_LIMIT}"
    assert with_limit(f"SELECT Id FROM Account LIMIT {MAX_LIMIT + 1}").endswith(f"LIMIT {MAX_LIMIT}")
    assert with_limit(f"SELECT Id FROM Account LIMIT {MAX_LIMIT}").endswith(f"LIMIT {MAX_LIMIT}")
    assert with_limit("SELECT Id FROM Account LIMIT 7").endswith("LIMIT 7")
    assert with_limit("select id from account limit 5000 offset 10") == f"select id from account limit {MAX_LIMIT} offset 10"


def test_limit_inside_string_literal_is_ignored():
    q = "SELECT Id FROM Account WHERE Name = 'limit 5'"
    assert with_limit(q) == q + " LIMIT 50"
    big = "SELECT Id FROM Account WHERE Name = 'limit 99999'"
    assert with_limit(big) == big + " LIMIT 50"  # literal is not rewritten
    esc = "SELECT Id FROM Account WHERE Name = 'O\\'Brien limit 5'"
    assert with_limit(esc) == esc + " LIMIT 50"


def test_subquery_limit_does_not_count_as_outer_limit():
    q = "SELECT Id, (SELECT Id FROM Contacts LIMIT 5) FROM Account"
    assert with_limit(q) == q + " LIMIT 50"
    assert with_limit(q + " LIMIT 99999").endswith(f"LIMIT {MAX_LIMIT}")
    assert "LIMIT 5)" in with_limit(q + " LIMIT 99999")  # subquery limit untouched
'@

W "tests\test_rules.py" @'
from src.rules import find_issues, decide, proposal_errors

ITEM = {"Product2": {"Name": "Widget", "IsActive": True}, "Quantity": 2, "UnitPrice": 10}
ORDER = {"BillingStreet": "1 Main St", "TotalAmount": 20}

def test_clean_order_approved():
    assert decide(find_issues(ORDER, [ITEM])) == "approve"

def test_inactive_product_rejected():
    bad = {**ITEM, "Product2": {"Name": "Old", "IsActive": False}}
    assert decide(find_issues(ORDER, [bad])) == "reject"

def test_large_amount_goes_to_review():
    assert decide(find_issues({**ORDER, "TotalAmount": 60_000}, [ITEM])) == "review"

STAGES = {"Qualification", "Negotiation/Review"}
PROP = {"stage": "Negotiation/Review", "amount": 65000.0, "next_step": "Send contract", "task_subject": "Follow up"}

def test_valid_proposal_has_no_errors():
    assert proposal_errors(PROP, STAGES) == []
    assert proposal_errors({"task_subject": "Follow up"}, STAGES) == []

def test_proposal_unknown_stage():
    assert proposal_errors({**PROP, "stage": "Bogus"}, STAGES) == ["Unknown stage: Bogus"]

def test_proposal_non_positive_amount():
    assert proposal_errors({**PROP, "amount": 0}, STAGES) == ["Amount must be positive"]
    assert proposal_errors({**PROP, "amount": -5}, STAGES) == ["Amount must be positive"]

def test_proposal_text_limits():
    assert proposal_errors({**PROP, "next_step": "x" * 256}, STAGES) == ["Next step too long"]
    assert proposal_errors({**PROP, "task_subject": "x" * 256}, STAGES) == ["Task subject too long"]

def test_proposal_requires_subject():
    assert proposal_errors({**PROP, "task_subject": "   "}, STAGES) == ["Task subject required"]
    assert proposal_errors({k: v for k, v in PROP.items() if k != "task_subject"}, STAGES) == ["Task subject required"]
'@

W "scripts\check_env.py" @'
import os, sys
from dotenv import load_dotenv

load_dotenv()
need = ["ANTHROPIC_API_KEY"]
missing = [k for k in need if not os.getenv(k)]
if missing:
    sys.exit(f"Missing in .env: {missing}")

from src.sf_client import get_sf_readonly
sf = get_sf_readonly()
print("Salesforce OK. Accounts:", sf.query("SELECT COUNT() FROM Account")["totalSize"])
'@

W "scripts\seed_sample_data.py" @'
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
'@

# --- environment setup ---
if (-not (Test-Path ".venv")) { python -m venv .venv }
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
if (-not (Test-Path ".git")) { git init -b main }

Write-Host "Done. Fill in .env, then continue with the Part 5 prompt."