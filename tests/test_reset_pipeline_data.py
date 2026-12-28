import datetime as dt

import pytest

from scripts import reset_pipeline_data as reset
from scripts import seed_pipeline_data as seed

TODAY = dt.date(2026, 12, 28)


@pytest.fixture
def plan():
    return seed.build_plan(seed=7, today=TODAY)


def existing_from(plan):
    """An org that is exactly at the starting point."""
    acc = [{"Id": f"A{i}", **a} for i, a in enumerate(plan["accounts"])]
    return {
        "accounts": acc,
        "contacts": [{"Id": f"C{i}", "AccountId": f"A{c['account']}", **{k: v for k, v in c.items() if k != "account"}}
                     for i, c in enumerate(plan["contacts"])],
        "leads": [{"Id": f"L{i}", "IsConverted": False, **l} for i, l in enumerate(plan["leads"])],
        "opportunities": [{"Id": f"O{i}", "AccountId": f"A{o['account']}", **{k: v for k, v in o.items() if k != "account"}}
                          for i, o in enumerate(plan["opportunities"])],
        "tasks": [], "quotes": [], "orders": [],
    }


def nothing(d):
    return (not any(d["update"].values()) and not any(d["insert"].values())
            and not any(d["delete"].values()) and d["blocked_orders"] == 0)


def test_org_at_starting_point_needs_nothing(plan):
    assert nothing(reset.diff(plan, existing_from(plan)))


def test_changed_stage_amount_is_restored_in_place_keeping_id(plan):
    ex = existing_from(plan)
    ex["opportunities"][3]["StageName"] = "Closed Lost"
    ex["opportunities"][3]["Amount"] = 1.0
    d = reset.diff(plan, ex)
    assert d["update"]["opportunities"] == [
        {"Id": "O3", "StageName": plan["opportunities"][3]["StageName"], "Amount": plan["opportunities"][3]["Amount"]}]
    assert not d["insert"]["opportunities"]


def test_numbers_compare_numerically(plan):
    ex = existing_from(plan)
    ex["opportunities"][0]["Amount"] = float(plan["opportunities"][0]["Amount"])
    assert nothing(reset.diff(plan, ex))


def test_deleted_records_are_recreated(plan):
    ex = existing_from(plan)
    del ex["opportunities"][0]
    del ex["leads"][1]
    d = reset.diff(plan, ex)
    assert d["insert"]["opportunities"] == [0]
    assert d["insert"]["leads"] == [1]


def test_missing_account_recreates_account_and_children(plan):
    ex = existing_from(plan)
    gone = ex["accounts"].pop(0)
    d = reset.diff(plan, ex)
    assert d["insert"]["accounts"] == [0]
    assert all(plan["contacts"][i]["account"] == 0 for i in d["insert"]["contacts"]) and d["insert"]["contacts"]
    assert gone["Id"] not in d["delete"]["Account"]


def test_extras_converted_duplicates_quotes_orders_tasks_are_deleted(plan):
    ex = existing_from(plan)
    ex["opportunities"].append({"Id": "OX", "Name": "SR Deal extra", "AccountId": "A0", "StageName": "Prospecting"})
    ex["contacts"].append({"Id": "CX", "Email": "new@sr-seed.example.com", "AccountId": "A0"})
    ex["opportunities"].append({**ex["opportunities"][0], "Id": "ODUP"})
    ex["leads"][2]["IsConverted"] = True
    ex["tasks"] = [{"Id": "T1"}]
    ex["quotes"] = [{"Id": "Q1"}]
    ex["orders"] = [{"Id": "OR1", "Status": "Draft"}]
    d = reset.diff(plan, ex)
    assert set(d["delete"]["Opportunity"]) == {"OX", "ODUP"}
    assert d["delete"]["Contact"] == ["CX"]
    assert d["delete"]["Lead"] == ["L2"] and d["insert"]["leads"] == [2]
    assert d["delete"]["Task"] == ["T1"] and d["delete"]["Quote"] == ["Q1"] and d["delete"]["Order"] == ["OR1"]


def test_activated_orders_are_counted_not_deleted(plan):
    ex = existing_from(plan)
    ex["orders"] = [{"Id": "OR1", "Status": "Activated"}, {"Id": "OR2", "Status": "Draft"}]
    d = reset.diff(plan, ex)
    assert d["blocked_orders"] == 1 and d["delete"]["Order"] == ["OR2"]


class Bulk:
    def __init__(self, log, obj):
        self.log, self.obj = log, obj

    def _do(self, op, rows):
        self.log.append((op, self.obj, len(rows)))
        return [{"success": True, "id": f"{self.obj}{i}"} for i, _ in enumerate(rows)]

    def insert(self, rows): return self._do("insert", rows)
    def update(self, rows): return self._do("update", rows)
    def delete(self, rows): return self._do("delete", rows)


class FakeSF:
    sf_instance = "fake.my.salesforce.com"

    def __init__(self, existing, plan):
        self.log, self.ex, self.plan = [], existing, plan
        outer = self

        class _B:
            def __getattr__(self, obj):
                return Bulk(outer.log, obj)

        self.bulk = _B()

    def query(self, q):
        key = {"FROM Account": "accounts", "FROM Contact": "contacts", "FROM Lead": "leads",
               "FROM Opportunity": "opportunities", "FROM Task": "tasks", "FROM Quote": "quotes",
               "FROM Order": "orders"}
        for frag, name in key.items():
            if frag + " " in q:
                return {"done": True, "records": self.ex[name]}
        raise AssertionError(q)


def patch(monkeypatch, sf, ro=None):
    monkeypatch.setattr(reset, "get_sf", lambda: sf)
    monkeypatch.setattr(reset, "get_sf_readonly", lambda: ro or sf)


def test_dry_run_never_writes_or_opens_a_write_session(plan, monkeypatch):
    ex = existing_from(plan)
    ex["opportunities"][0]["StageName"] = "Closed Lost"
    sf = FakeSF(ex, plan)
    monkeypatch.setattr(reset, "get_sf", lambda: pytest.fail("write session opened"))
    monkeypatch.setattr(reset, "get_sf_readonly", lambda: sf)
    reset.main(ask=lambda _: pytest.fail("asked"), argv=["--dry-run"])
    assert sf.log == []


def test_anything_but_yes_writes_nothing(plan, monkeypatch):
    sf = FakeSF(existing_from(plan), plan)
    patch(monkeypatch, sf)
    with pytest.raises(SystemExit):
        reset.main(ask=lambda _: "no", argv=[])
    assert sf.log == []


def test_activated_order_aborts_before_any_write(plan, monkeypatch):
    ex = existing_from(plan)
    ex["orders"] = [{"Id": "OR1", "Status": "Activated"}]
    sf = FakeSF(ex, plan)
    patch(monkeypatch, sf)
    with pytest.raises(SystemExit, match="activated Order"):
        reset.main(ask=lambda _: "yes", argv=[])
    assert sf.log == []


def test_confirmed_reset_deletes_children_first_then_restores_then_recreates_tasks(plan, monkeypatch):
    ex = existing_from(plan)
    ex["opportunities"][0]["StageName"] = "Closed Lost"
    ex["quotes"] = [{"Id": "Q1"}]
    ex["tasks"] = [{"Id": "T1"}]
    sf = FakeSF(ex, plan)
    patch(monkeypatch, sf)
    reset.main(ask=lambda _: "yes", argv=[])
    ops = [(o, obj) for o, obj, _ in sf.log]
    assert ops.index(("delete", "Task")) < ops.index(("delete", "Quote")) < ops.index(("update", "Opportunity"))
    assert ops[-1] == ("insert", "Task")
    assert sf.log[-1][2] == len(plan["tasks"])
