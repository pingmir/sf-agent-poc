"""UC1: natural-language question -> read-only SOQL agent.

Business rules live in src/guards.py (plain Python). The LLM only drafts and explains SOQL.
Run the demo:  python -m src.uc1_soql_agent
"""
import json
import re

from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_core.tools import tool
from simple_salesforce.exceptions import SalesforceError

from src.guards import is_safe_select, with_limit
from src.sf_client import get_sf_readonly

MODEL = "anthropic:claude-sonnet-5-5"
DEMO_QUESTION = "open opportunities over 50000 closing this month"

_OBJECT_NAME = re.compile(r"^[A-Za-z][A-Za-z0-9_]{0,79}$")
_MAX_PICKLIST = 25
_MAX_ROWS = 200

SYSTEM_PROMPT = """You answer questions about Salesforce data by writing SOQL.
- If you are unsure of an object or field API name, call describe_object first. Do not guess.
- Run queries with run_soql. Only a single SELECT is allowed; a rejection means rewrite it.
- Always show the exact SOQL you used (from the tool result) before explaining the answer.
- Explain results briefly. Do not invent records; report only what the tool returned."""


def _clean(value):
    """Drop the 'attributes' metadata from records, recursively."""
    if isinstance(value, dict):
        return {k: _clean(v) for k, v in value.items() if k != "attributes"}
    if isinstance(value, list):
        return [_clean(v) for v in value]
    return value


@tool
def describe_object(name: str) -> str:
    """Describe a Salesforce object (e.g. Opportunity): field API names, types, labels,
    relationships and picklist values. Use it when unsure about field names."""
    if not _OBJECT_NAME.match(name or ""):
        return "Rejected: object name must be a Salesforce API name (letters, digits, underscore)."
    try:
        meta = get_sf_readonly().restful(f"sobjects/{name}/describe")
    except SalesforceError as e:
        return f"Salesforce error: {e}"
    fields = []
    for f in meta.get("fields", []):
        item = {"name": f["name"], "type": f["type"], "label": f["label"]}
        if f.get("referenceTo"):
            item["referenceTo"] = f["referenceTo"]
        picks = [p["value"] for p in f.get("picklistValues", []) if p.get("active")]
        if picks:
            item["picklist"] = picks[:_MAX_PICKLIST]
        fields.append(item)
    return json.dumps({"name": meta.get("name"), "fields": fields})


@tool
def run_soql(query: str) -> str:
    """Run one read-only SOQL SELECT query and return JSON rows. A LIMIT 50 is added if the
    query has no LIMIT. Anything other than a single SELECT is rejected."""
    if not is_safe_select(query):
        return "Rejected: only a single SOQL SELECT statement is allowed (no ';', no DML)."
    soql = with_limit(query)
    try:
        res = get_sf_readonly().query(soql)
    except SalesforceError as e:
        return f"Salesforce error: {e}\nSOQL: {soql}"
    rows = [_clean(r) for r in res["records"]]
    return json.dumps(
        {
            "soql": soql,
            "totalSize": res["totalSize"],
            "returned": min(len(rows), _MAX_ROWS),
            "truncated": len(rows) > _MAX_ROWS,
            "records": rows[:_MAX_ROWS],
        },
        default=str,
    )


def build_agent():
    return create_agent(MODEL, [describe_object, run_soql], system_prompt=SYSTEM_PROMPT)


if __name__ == "__main__":
    load_dotenv()  # ANTHROPIC_API_KEY
    result = build_agent().invoke({"messages": [{"role": "user", "content": DEMO_QUESTION}]})
    print(result["messages"][-1].text)
