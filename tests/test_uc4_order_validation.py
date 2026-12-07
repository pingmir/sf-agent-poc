import pytest

from src import uc4_order_validation as uc4
from src.guards import sentence_count
from src.rules import decide, find_issues

OID = "801000000000001AAA"
GOOD_ITEM = {"Quantity": 2, "UnitPrice": 10.0, "Product2": {"Name": "Widget", "IsActive": True}}
GOOD_ORDER = {"Id": OID, "OrderNumber": "00000100", "Status": "Draft", "TotalAmount": 20.0,
              "BillingStreet": "1 Main St", "Account": {"Name": "Acme"}}


class FakeSF:
    """Read-only: any attribute other than query() fails the test."""

    def __init__(self, order=GOOD_ORDER, items=(GOOD_ITEM,)):
        self.order, self.items, self.queries = order, list(items), []

    def query(self, q):
        self.queries.append(q)
        if "FROM OrderItem" in q:
            recs = [{"attributes": {}, **i, "Product2": ({"attributes": {}, **i["Product2"]} if i.get("Product2") else None)}
                    for i in self.items]
        else:
            recs = [{"attributes": {}, **self.order}] if self.order else []
        return {"totalSize": len(recs), "records": recs}

    def __getattr__(self, name):
        raise AssertionError(f"unexpected sf.{name}: UC4 must be read-only")


def _run(monkeypatch, order=GOOD_ORDER, items=(GOOD_ITEM,), llm="Rejected for X. Fix it."):
    sf = FakeSF(order, items)
    monkeypatch.setattr(uc4, "get_sf_readonly", lambda: sf)
    monkeypatch.setattr(uc4, "write_message", lambda state: llm)
    return sf, uc4.build_graph().invoke({"order_id": OID})


@pytest.mark.parametrize(
    "order,items,expected",
    [
        (GOOD_ORDER, [GOOD_ITEM], "approve"),
        ({**GOOD_ORDER, "TotalAmount": 60_000}, [GOOD_ITEM], "review"),
        ({**GOOD_ORDER, "BillingStreet": None}, [GOOD_ITEM], "reject"),
        (GOOD_ORDER, [], "reject"),
        (GOOD_ORDER, [{**GOOD_ITEM, "Product2": {"Name": "Old", "IsActive": False}}], "reject"),
        (GOOD_ORDER, [{**GOOD_ITEM, "Quantity": 0}], "reject"),
        (GOOD_ORDER, [{**GOOD_ITEM, "UnitPrice": -1}], "reject"),
        ({**GOOD_ORDER, "TotalAmount": 60_000, "BillingStreet": ""}, [GOOD_ITEM], "reject"),  # hard beats review
        (GOOD_ORDER, [{**GOOD_ITEM, "Product2": None}], "reject"),  # unknown product is conservative
    ],
)
def test_decision_comes_from_rules_and_routes_to_matching_action(monkeypatch, order, items, expected):
    _, out = _run(monkeypatch, order, items)
    assert out["decision"] == expected
    assert out["action"] == uc4.ACTIONS[expected]
    # independent recomputation from the rules module
    clean = [{**i, "Product2": i["Product2"] or {"Name": "(unknown)", "IsActive": False}} for i in items]
    assert out["decision"] == decide(find_issues(order, clean))


def test_llm_cannot_change_decision(monkeypatch):
    _, out = _run(monkeypatch, {**GOOD_ORDER, "BillingStreet": None}, [GOOD_ITEM], llm="Approved! Go ahead.")
    assert out["decision"] == "reject"
    assert "decision" not in uc4.explain({"order": GOOD_ORDER, "decision": "reject", "issues": [], "action": "a."})


@pytest.mark.parametrize("bad_llm", ["", "One sentence only.", "One. Two. Three.", "no punctuation"])
def test_non_two_sentence_message_falls_back(monkeypatch, bad_llm):
    _, out = _run(monkeypatch, {**GOOD_ORDER, "BillingStreet": None}, [GOOD_ITEM], llm=bad_llm)
    assert out["message"] == uc4.fallback_message(out)
    assert sentence_count(out["message"]) == 2
    assert "Missing billing address" in out["message"]


def test_two_sentence_llm_message_is_used(monkeypatch):
    _, out = _run(monkeypatch, llm="It was approved. Proceed to activation.")
    assert out["message"] == "It was approved. Proceed to activation."


@pytest.mark.parametrize("decision,issues", [
    ("approve", []), ("review", [("OVER_LIMIT", "Amount above review limit")]),
    ("reject", [("NO_ITEMS", "Order has no line items"), ("NO_BILLING", "Missing billing address")]),
])
def test_fallback_is_always_two_sentences(decision, issues):
    msg = uc4.fallback_message({"decision": decision, "issues": issues, "action": uc4.ACTIONS[decision]})
    assert sentence_count(msg) == 2


@pytest.mark.parametrize("bad", ["", "abc", OID + "\n", "801' OR Id != '"])
def test_bad_order_id_fails_before_session(monkeypatch, bad):
    calls = []
    monkeypatch.setattr(uc4, "get_sf_readonly", lambda: calls.append(1))
    with pytest.raises(ValueError):
        uc4.build_graph().invoke({"order_id": bad})
    assert calls == []


def test_missing_order_raises(monkeypatch):
    monkeypatch.setattr(uc4, "get_sf_readonly", lambda: FakeSF(order=None))
    with pytest.raises(LookupError):
        uc4.build_graph().invoke({"order_id": OID})


def test_queries_are_guarded_and_items_not_truncated(monkeypatch):
    sf, out = _run(monkeypatch)
    assert len(sf.queries) == 2 and all(q.startswith("SELECT") for q in sf.queries)
    assert "LIMIT 50" in sf.queries[0]
    assert "LIMIT 2000" in sf.queries[1] and "LIMIT 50" not in sf.queries[1]
    assert "attributes" not in out["order"] and "attributes" not in out["items"][0]
