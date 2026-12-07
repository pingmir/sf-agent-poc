"""UC4: order validation.

load -> check -> decide -> (approve | review | reject) -> explain -> END.
The decision is plain Python (src/rules.py: find_issues, decide). The LLM only writes a
2-sentence message for the rep and cannot change the decision. Read-only: no Salesforce writes.
Demo:  python -m src.uc4_order_validation <OrderId> [<OrderId> ...]
"""
import json
import sys
from typing import TypedDict

from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langgraph.graph import END, START, StateGraph

from src.guards import is_safe_select, is_sf_id, sentence_count, with_limit
from src.rules import decide, find_issues
from src.sf_client import get_sf_readonly

MODEL = "anthropic:claude-sonnet-5-5"
ACTIONS = {
    "approve": "The order can proceed to activation.",
    "review": "Route the order to a manager for review before activation.",
    "reject": "Do not activate the order; fix the listed issues and resubmit it.",
}
_VERB = {"approve": "approved", "review": "sent for review", "reject": "rejected"}

SYSTEM_PROMPT = """You write a short message for a sales rep about an order validation result.
The decision was made by fixed rules and is final: never change, soften or question it.
Write exactly 2 sentences: the first states the decision and the reasons (use the issue messages),
the second tells the rep what to do next. Use only the facts provided."""


class State(TypedDict, total=False):
    order_id: str
    order: dict
    items: list[dict]
    issues: list[tuple[str, str]]
    decision: str
    action: str
    message: str


def _clean(value):
    if isinstance(value, dict):
        return {k: _clean(v) for k, v in value.items() if k != "attributes"}
    if isinstance(value, list):
        return [_clean(v) for v in value]
    return value


def _select(sf, soql: str) -> list[dict]:
    if not is_safe_select(soql):
        raise ValueError("unsafe query")
    return [_clean(r) for r in sf.query(with_limit(soql))["records"]]


def load(state: State) -> dict:
    oid = state["order_id"]
    if not is_sf_id(oid):
        raise ValueError("order_id must be a 15 or 18 character Salesforce Id")
    sf = get_sf_readonly()
    orders = _select(
        sf,
        "SELECT Id, OrderNumber, Status, TotalAmount, BillingStreet, Account.Name "
        f"FROM Order WHERE Id = '{oid}'",
    )
    if not orders:
        raise LookupError(f"Order {oid} not found")
    # explicit LIMIT 2000 (Salesforce max items per order) so no line item is silently dropped
    items = _select(
        sf,
        "SELECT Quantity, UnitPrice, Product2.Name, Product2.IsActive "
        f"FROM OrderItem WHERE OrderId = '{oid}' LIMIT 2000",
    )
    for i in items:
        if not i.get("Product2"):  # unknown product -> treated as inactive (conservative)
            i["Product2"] = {"Name": "(unknown)", "IsActive": False}
    return {"order": orders[0], "items": items}


def check(state: State) -> dict:
    return {"issues": find_issues(state["order"], state["items"])}


def decide_node(state: State) -> dict:
    return {"decision": decide(state["issues"])}


def _outcome(name: str):
    return lambda state: {"action": ACTIONS[name]}


def write_message(state: State) -> str:
    """LLM wording only. The decision, issues and action are passed in as fixed facts."""
    order = state["order"]
    facts = {
        "order_number": order.get("OrderNumber"),
        "account": (order.get("Account") or {}).get("Name"),
        "total": order.get("TotalAmount"),
        "decision": state["decision"],
        "issues": [m for _, m in state["issues"]],
        "next_action": state["action"],
    }
    llm = init_chat_model(MODEL)
    return llm.invoke([("system", SYSTEM_PROMPT), ("human", json.dumps(facts, default=str))]).text.strip()


def fallback_message(state: State) -> str:
    decision, issues = state["decision"], state["issues"]
    if issues:
        first = f"This order was {_VERB[decision]} because: {'; '.join(m for _, m in issues)}."
    else:
        first = f"This order passed every check and was {_VERB[decision]}."
    return f"{first} {state['action']}"


def explain(state: State) -> dict:
    message = write_message(state)
    if sentence_count(message) != 2:
        message = fallback_message(state)
    return {"message": message}  # never touches `decision`


def build_graph():
    g = StateGraph(State)
    g.add_node("load", load)
    g.add_node("check", check)
    g.add_node("decide", decide_node)
    for name in ("approve", "review", "reject"):
        g.add_node(name, _outcome(name))
    g.add_node("explain", explain)
    g.add_edge(START, "load")
    g.add_edge("load", "check")
    g.add_edge("check", "decide")
    g.add_conditional_edges("decide", lambda s: s["decision"], ["approve", "review", "reject"])
    for name in ("approve", "review", "reject"):
        g.add_edge(name, "explain")
    g.add_edge("explain", END)
    return g.compile()


if __name__ == "__main__":
    load_dotenv()  # ANTHROPIC_API_KEY
    if len(sys.argv) < 2:
        sys.exit("usage: python -m src.uc4_order_validation <OrderId> [<OrderId> ...]")
    app = build_graph()
    for oid in sys.argv[1:]:
        out = app.invoke({"order_id": oid})
        o = out["order"]
        print(f"== Order {o['OrderNumber']} ({(o.get('Account') or {}).get('Name')}), total {o['TotalAmount']}")
        print(f"Decision: {out['decision']}  Issues: {[c for c, _ in out['issues']] or 'none'}")
        print(f"Message: {out['message']}\n")
