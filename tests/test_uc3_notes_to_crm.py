import pytest
from langgraph.types import Command

from src import uc3_notes_to_crm as uc3
from src.sf_client import ReadOnlySF

OPP = "006000000000001AAA"
STAGES = ["Qualification", "Negotiation/Review"]
PROPOSAL = dict(stage="Negotiation/Review", amount=65000.0, close_date="2026-12-31", next_step="Send contract",
                task_subject="Send contract", task_due_date="2026-12-11", task_description="Per call")


class FakeSF:
    def __init__(self, records=True):
        self.writes, self.queries, self.records = [], [], records
        outer = self

        class _Opp:
            def update(self, rid, data):
                outer.writes.append(("Opportunity.update", rid, data))
                return 204

        class _Task:
            def create(self, data):
                outer.writes.append(("Task.create", data))
                return {"id": "00T000000000001AAA", "success": True}

        self.Opportunity, self.Task = _Opp(), _Task()

    def query(self, q):
        self.queries.append(q)
        rec = [{"attributes": {}, "Id": OPP, "Name": "Deal", "StageName": "Qualification",
                "Amount": 60000.0, "CloseDate": "2026-12-31", "NextStep": None}]
        return {"totalSize": len(rec), "records": rec if self.records else []}

    def restful(self, path, **kw):
        return {"fields": [{"name": "StageName",
                            "picklistValues": [{"value": s, "active": True} for s in STAGES]}]}


@pytest.fixture
def env(monkeypatch):
    sf, calls, full_calls = FakeSF(), [], []
    # reads get a ReadOnlySF view (no write methods); only `write` may obtain the full client
    monkeypatch.setattr(uc3, "get_sf_readonly", lambda: calls.append(1) or ReadOnlySF(sf))
    monkeypatch.setattr(uc3, "get_sf", lambda: calls.append(1) or full_calls.append(1) or sf)
    monkeypatch.setattr(uc3, "propose", lambda notes, current: uc3.Proposal(**PROPOSAL))
    sf.factory_calls = calls  # any session (read or write)
    sf.full_calls = full_calls  # write-capable client only
    return sf


def _start():
    app, cfg = uc3.build_graph(), {"configurable": {"thread_id": "t"}}
    return app, cfg, app.invoke({"notes": "n", "opportunity_id": OPP}, cfg)


def test_nothing_written_before_approval(env):
    _, _, first = _start()
    assert "__interrupt__" in first
    assert env.writes == []
    payload = first["__interrupt__"][0].value
    assert payload["opportunity_update"]["StageName"] == "Negotiation/Review"
    assert payload["task_create"]["WhatId"] == OPP


# note: Command(resume=None) is not a valid LangGraph resume value (internal UnboundLocalError)
@pytest.mark.parametrize("resume", [False, 0, "", "yes", "true", 1, {"approved": True}])
def test_rejection_makes_no_write_call(env, resume):
    app, cfg, _ = _start()
    final = app.invoke(Command(resume=resume), cfg)
    assert env.writes == []
    assert env.full_calls == []  # a rejection never even obtains the write-capable client
    assert final["approved"] is False
    assert "result" not in final


def test_approval_writes_update_then_task(env):
    app, cfg, _ = _start()
    final = app.invoke(Command(resume=True), cfg)
    assert env.writes == [
        ("Opportunity.update", OPP, {"StageName": "Negotiation/Review", "Amount": 65000.0,
                                      "CloseDate": "2026-12-31", "NextStep": "Send contract"}),
        ("Task.create", {"Subject": "Send contract", "WhatId": OPP, "Status": "Not Started",
                         "ActivityDate": "2026-12-11", "Description": "Per call"}),
    ]
    assert final["result"]["task_id"] == "00T000000000001AAA"
    assert env.full_calls == [1]  # the write-capable client is obtained exactly once, in `write`


@pytest.mark.parametrize("bad", ["", "abc", OPP + "\n", "006' OR Id != '"])
def test_bad_id_fails_before_any_session(env, bad):
    app, cfg = uc3.build_graph(), {"configurable": {"thread_id": "t"}}
    with pytest.raises(ValueError):
        app.invoke({"notes": "n", "opportunity_id": bad}, cfg)
    assert env.factory_calls == [] and env.writes == []


def test_invalid_proposal_ends_without_prompt_or_write(env, monkeypatch):
    monkeypatch.setattr(uc3, "propose",
                        lambda n, c: uc3.Proposal(**{**PROPOSAL, "stage": "Bogus"}))
    _, _, out = _start()
    assert "__interrupt__" not in out and out["errors"] == ["Unknown stage: Bogus"]
    assert env.writes == [] and env.full_calls == []


def test_missing_opportunity_ends_without_write(env):
    env.records = False
    _, _, out = _start()
    assert "__interrupt__" not in out and "not found" in out["errors"][0]
    assert env.writes == [] and env.full_calls == []


@pytest.mark.parametrize("state", [{}, {"approved": False}, {"approved": "yes"}])
def test_write_node_refuses_without_approval(env, state):
    with pytest.raises(RuntimeError):
        uc3.write({**state, "opportunity_id": OPP, "proposal": PROPOSAL})
    assert env.factory_calls == [] and env.writes == []


@pytest.mark.parametrize("bad", ["", "abc", OPP + "\n", "006' OR Id != '", None])
def test_write_node_revalidates_id_even_when_approved(env, bad):
    with pytest.raises(ValueError):
        uc3.write({"approved": True, "opportunity_id": bad, "proposal": PROPOSAL})
    assert env.factory_calls == [] and env.writes == []


def test_reads_go_through_select_guard(env):
    _start()
    assert env.queries and all(q.startswith("SELECT") and "LIMIT" in q for q in env.queries)


def test_build_updates_skips_none_and_task_optionals():
    p = {**PROPOSAL, "stage": None, "amount": None, "close_date": None, "next_step": None,
         "task_due_date": None, "task_description": None}
    assert uc3.build_updates(p) == {}
    assert uc3.build_task(p, OPP) == {"Subject": "Send contract", "WhatId": OPP, "Status": "Not Started"}
