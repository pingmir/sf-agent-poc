"""UC2: Account 360 agent (read-only).

Tools fetch data with fixed SOQL templates; every account_id is validated by is_sf_id.
The LLM only summarises tool data into a fixed Report; Python renders it.
Run the demo:  python -m src.uc2_account360
"""
import json
import re

from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_core.tools import tool
from pydantic import BaseModel, Field, field_validator
from simple_salesforce.exceptions import SalesforceError

from src.guards import is_safe_select, is_sf_id, with_limit
from src.sf_client import get_sf_readonly

MODEL = "anthropic:claude-sonnet-5-5"
DEMO_QUESTION = "Give me an account 360 for Demo Acme"
_MAX_NAME = 80
_MAX_NEXT_ACTIONS = 3
_CONTROL = re.compile(r"[\x00-\x1f\x7f]")
_BAD_ID = "Rejected: account_id must be a 15 or 18 character Salesforce Id. Use find_account to get one."

SYSTEM_PROMPT = """You build an account 360 using ONLY data returned by the tools.
- Call find_account first to resolve the name to an Id (prefer the exact name match; if the match is
  ambiguous or missing, say so in the overview).
- Then call get_contacts, get_open_opps and get_cases with that Id.
- Never invent facts. If a tool returns nothing for a section, leave that list empty.
- Fill the report: overview, key_contacts, open_deals, support_issues, and next_actions
  (max 3, each justified by data you actually saw)."""


def _clean(value):
    """Drop the 'attributes' metadata from records, recursively."""
    if isinstance(value, dict):
        return {k: _clean(v) for k, v in value.items() if k != "attributes"}
    if isinstance(value, list):
        return [_clean(v) for v in value]
    return value


def _soql_literal(s: str) -> str:
    """Escape a string for use inside a single-quoted SOQL LIKE pattern."""
    return re.sub(r"([\\'\"%_])", r"\\\1", s)


def _query(soql: str) -> str:
    if not is_safe_select(soql):  # defence in depth: templates are fixed
        return "Rejected: only a single SOQL SELECT statement is allowed."
    soql = with_limit(soql)
    try:
        res = get_sf_readonly().query(soql)
    except SalesforceError as e:
        return f"Salesforce error: {e}\nSOQL: {soql}"
    return json.dumps(
        {"totalSize": res["totalSize"], "records": [_clean(r) for r in res["records"]]},
        default=str,
    )


@tool
def find_account(name: str) -> str:
    """Find accounts whose name contains the given text. Returns Id, Name, Industry, Type,
    revenue, size, contact details and owner. Use the Id with the other tools."""
    name = (name or "").strip()
    if not name or len(name) > _MAX_NAME or _CONTROL.search(name):
        return "Rejected: name must be 1-80 printable characters."
    return _query(
        "SELECT Id, Name, Industry, Type, AnnualRevenue, NumberOfEmployees, Phone, Website, "
        "BillingCity, BillingCountry, Owner.Name FROM Account "
        f"WHERE Name LIKE '%{_soql_literal(name)}%' ORDER BY Name LIMIT 10"
    )


@tool
def get_contacts(account_id: str) -> str:
    """Contacts of an account (by Salesforce Id): name, title, email, phone, department."""
    if not is_sf_id(account_id):
        return _BAD_ID
    return _query(
        "SELECT Id, Name, Title, Email, Phone, Department FROM Contact "
        f"WHERE AccountId = '{account_id}' ORDER BY Name LIMIT 25"
    )


@tool
def get_open_opps(account_id: str) -> str:
    """Open opportunities of an account (by Salesforce Id): name, amount, stage, close date."""
    if not is_sf_id(account_id):
        return _BAD_ID
    return _query(
        "SELECT Id, Name, Amount, StageName, CloseDate, Probability, Owner.Name FROM Opportunity "
        f"WHERE AccountId = '{account_id}' AND IsClosed = false ORDER BY CloseDate LIMIT 25"
    )


@tool
def get_cases(account_id: str) -> str:
    """Open support cases of an account (by Salesforce Id): number, subject, status, priority."""
    if not is_sf_id(account_id):
        return _BAD_ID
    return _query(
        "SELECT Id, CaseNumber, Subject, Status, Priority, CreatedDate, Contact.Name FROM Case "
        f"WHERE AccountId = '{account_id}' AND IsClosed = false ORDER BY CreatedDate DESC LIMIT 25"
    )


TOOLS = [find_account, get_contacts, get_open_opps, get_cases]


class Report(BaseModel):
    overview: str = Field(description="2-3 sentences about the account, from tool data only.")
    key_contacts: list[str] = Field(description="One line per contact: name, title, email.")
    open_deals: list[str] = Field(description="One line per open opportunity: name, amount, stage, close date.")
    support_issues: list[str] = Field(description="One line per open case: number, subject, status, priority.")
    next_actions: list[str] = Field(description="At most 3 suggested next actions grounded in the data.")

    @field_validator("next_actions")
    @classmethod
    def _cap(cls, v: list[str]) -> list[str]:
        return v[:_MAX_NEXT_ACTIONS]


def render(r: Report) -> str:
    def bullets(items: list[str]) -> str:
        return "\n".join(f"- {i}" for i in items) or "- None found"

    return "\n\n".join(
        [
            f"## Overview\n{r.overview}",
            f"## Key contacts\n{bullets(r.key_contacts)}",
            f"## Open deals\n{bullets(r.open_deals)}",
            f"## Support issues\n{bullets(r.support_issues)}",
            f"## Next actions\n{bullets(r.next_actions)}",
        ]
    )


def build_agent():
    return create_agent(MODEL, TOOLS, system_prompt=SYSTEM_PROMPT, response_format=Report)


if __name__ == "__main__":
    load_dotenv()  # ANTHROPIC_API_KEY
    result = build_agent().invoke({"messages": [{"role": "user", "content": DEMO_QUESTION}]})
    print(render(result["structured_response"]))
