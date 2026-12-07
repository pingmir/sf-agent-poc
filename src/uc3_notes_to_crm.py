"""UC3: meeting notes -> CRM update proposal -> human approval -> write.

extract (LLM, structured output) -> approve (interrupt) -> write -> END.
Rules are plain Python (src/rules.py, src/guards.py). The ONLY Salesforce writes are in the
`write` node, reachable only through an approved interrupt.
Demo:  python -m src.uc3_notes_to_crm <OpportunityId> [--reject]
"""
import json
import sys
from datetime import date
from typing import TypedDict

from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
from pydantic import BaseModel, Field

from src.guards import is_safe_select, is_sf_id, with_limit
from src.rules import proposal_errors
from src.sf_client import get_sf, get_sf_readonly

MODEL = "anthropic:claude-sonnet-5-5"
DEMO_NOTES = (
    "Call with the customer: budget approved at 65000, they want to move to Negotiation/Review. "
    "I will send the contract by Friday. Follow up next Tuesday."
)


class Proposal(BaseModel):
    stage: str | None = Field(None, description="New stage, only if the notes clearly say the deal moved; an existing stage name.")
    amount: float | None = Field(None, description="New amount, only if the notes state one.")
    close_date: date | None = Field(None, description="New close date, only if stated.")
    next_step: str | None = Field(None, description="Short next-step text (max 255 chars).")
    task_subject: str = Field(description="Subject of one follow-up task (max 255 chars).")
    task_due_date: date | None = Field(None, description="Task due date, only if stated.")
    task_description: str | None = Field(None, description="Task details taken from the notes.")


class State(TypedDict, total=False):
    notes: str
    opportunity_id: str
    current: dict
    proposal: dict
    errors: list[str]
    approved: bool
    result: dict


def propose(notes: str, current: dict) -> Proposal:
    """LLM extraction only. It proposes; rules validate; a human approves."""
    llm = init_chat_model(MODEL).with_structured_output(Proposal, method="json_schema")
    system = (
        f"Today is {date.today().isoformat()}. Extract CRM updates from the sales notes. "
        "Propose a change only for what the notes explicitly state; leave other fields null. "
        f"Current opportunity: {json.dumps(current, default=str)}"
    )
    return llm.invoke([("system", system), ("human", notes)])


def build_updates(p: dict) -> dict:
    fields = {"stage": "StageName", "amount": "Amount", "close_date": "CloseDate", "next_step": "NextStep"}
    return {sf_name: p[k] for k, sf_name in fields.items() if p.get(k) is not None}


def build_task(p: dict, opp_id: str) -> dict:
    task = {"Subject": p["task_subject"], "WhatId": opp_id, "Status": "Not Started"}
    if p.get("task_due_date"):
        task["ActivityDate"] = p["task_due_date"]
    if p.get("task_description"):
        task["Description"] = p["task_description"]
    return task


def _read_opportunity(sf, opp_id: str) -> dict | None:
    soql = f"SELECT Id, Name, StageName, Amount, CloseDate, NextStep FROM Opportunity WHERE Id = '{opp_id}'"
    if not is_safe_select(soql):
        raise ValueError("unsafe query")
    records = sf.query(with_limit(soql))["records"]
    return {k: v for k, v in records[0].items() if k != "attributes"} if records else None


def _stages(sf) -> set[str]:
    fields = sf.restful("sobjects/Opportunity/describe")["fields"]
    stage = next(f for f in fields if f["name"] == "StageName")
    return {p["value"] for p in stage["picklistValues"] if p.get("active")}


def extract(state: State) -> dict:
    opp_id = state["opportunity_id"]
    if not is_sf_id(opp_id):
        raise ValueError("opportunity_id must be a 15 or 18 character Salesforce Id")
    sf = get_sf_readonly()  # reads only; the full client is obtained solely in `write`
    current = _read_opportunity(sf, opp_id)
    if current is None:
        return {"errors": [f"Opportunity {opp_id} not found"]}
    proposal = propose(state["notes"], current).model_dump(mode="json")
    return {"current": current, "proposal": proposal, "errors": proposal_errors(proposal, _stages(sf))}


def approve(state: State) -> dict:
    # No side effects before interrupt(): LangGraph re-runs this node from the top on resume.
    decision = interrupt(
        {
            "opportunity_id": state["opportunity_id"],
            "current": state["current"],
            "opportunity_update": build_updates(state["proposal"]),
            "task_create": build_task(state["proposal"], state["opportunity_id"]),
        }
    )
    return {"approved": decision is True}


def write(state: State) -> dict:
    """The ONLY place that writes to Salesforce."""
    if state.get("approved") is not True:
        raise RuntimeError("write reached without approval")
    opp_id, proposal = state["opportunity_id"], state["proposal"]
    if not is_sf_id(opp_id):  # re-validate at the write site; do not trust upstream state
        raise ValueError("opportunity_id must be a 15 or 18 character Salesforce Id")
    sf = get_sf()
    updates = build_updates(proposal)
    if updates:
        sf.Opportunity.update(opp_id, updates)
    task = sf.Task.create(build_task(proposal, opp_id))
    return {"result": {"updated_fields": sorted(updates), "task_id": task["id"]}}


def build_graph():
    g = StateGraph(State)
    g.add_node("extract", extract)
    g.add_node("approve", approve)
    g.add_node("write", write)
    g.add_edge(START, "extract")
    g.add_conditional_edges("extract", lambda s: END if s.get("errors") else "approve", ["approve", END])
    g.add_conditional_edges("approve", lambda s: "write" if s["approved"] else END, ["write", END])
    g.add_edge("write", END)
    return g.compile(checkpointer=InMemorySaver())


if __name__ == "__main__":
    load_dotenv()  # ANTHROPIC_API_KEY
    ids = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(ids) != 1:
        sys.exit("usage: python -m src.uc3_notes_to_crm <OpportunityId> [--reject]")
    go = "--reject" not in sys.argv
    app = build_graph()
    cfg = {"configurable": {"thread_id": "demo"}}
    out = app.invoke({"notes": DEMO_NOTES, "opportunity_id": ids[0]}, cfg)
    if "__interrupt__" not in out:
        sys.exit(f"No proposal: {out.get('errors')}")
    print("PROPOSAL (nothing written yet):")
    print(json.dumps(out["__interrupt__"][0].value, indent=2, default=str))
    print(f"\nResuming with {go} ...")
    out = app.invoke(Command(resume=go), cfg)
    print("Result:", out.get("result") or "rejected - nothing written")
