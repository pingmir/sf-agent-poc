import datetime as dt
from collections import Counter

import pytest

from scripts import cleanup_pipeline_data as cleanup
from scripts import seed_pipeline_data as seed

TODAY = dt.date(2026, 12, 28)


class FakeBulk:
    def __init__(self, log, obj, fail=()):
        self.log, self.obj, self.fail = log, obj, fail

    def insert(self, rows):
        self.log.append(("insert", self.obj, rows))
        if self.obj in self.fail:
            return [{"success": False, "errors": ["REQUIRED_FIELD_MISSING"]} for _ in rows]
        return [{"success": True, "id": f"{self.obj}{i:04d}"} for i, _ in enumerate(rows)]

    def delete(self, rows):
        self.log.append(("delete", self.obj, rows))
        return [{"success": True} for _ in rows]


class FakeSF:
    sf_instance = "fake.my.salesforce.com"

    def __init__(self, existing=None, fail=()):
        self.log, self.existing = [], existing or {}

        outer = self

        class _Bulk:
            def __getattr__(self, obj):
                return FakeBulk(outer.log, obj, fail)

        self.bulk = _Bulk()

    def query_all(self, q):
        obj = q.split(" FROM ")[1].split()[0]
        self.log.append(("query", obj, q))
        return {"records": [{"Id": i} for i in self.existing.get(obj, [])]}


@pytest.fixture
def plan():
    return seed.build_plan(seed=7, today=TODAY)


def test_counts(plan):
    assert {k: len(v) for k, v in plan.items()} == {
        "accounts": 100, "contacts": 200, "leads": 60, "opportunities": 150, "tasks": 100}


def test_every_stage_appears_and_closed_deals_are_in_the_past(plan):
    stages = Counter(o["StageName"] for o in plan["opportunities"])
    assert set(stages) == set(seed.OPEN_STAGES + seed.CLOSED_STAGES)
    for o in plan["opportunities"]:
        d = dt.date.fromisoformat(o["CloseDate"])
        assert (d < TODAY) == (o["StageName"] in seed.CLOSED_STAGES)
        assert 5000 <= o["Amount"] <= 250000


def test_tasks_only_hang_off_open_opportunities(plan):
    for t in plan["tasks"]:
        assert plan["opportunities"][t["opportunity"]]["StageName"] in seed.OPEN_STAGES
        assert dt.date.fromisoformat(t["ActivityDate"]) >= TODAY


def test_names_are_unique_and_marked(plan):
    names = [a["Name"] for a in plan["accounts"]] + [l["Company"] for l in plan["leads"]]
    assert len(names) == len(set(names))
    assert all(n.startswith("SR ") for n in names)
    assert all(o["Name"].startswith("SR ") for o in plan["opportunities"])
    assert all(t["Subject"].startswith("SR ") for t in plan["tasks"])
    emails = [c["Email"] for c in plan["contacts"]] + [l["Email"] for l in plan["leads"]]
    assert len(emails) == len(set(emails))
    assert all(e.endswith("@sr-seed.example.com") for e in emails)


def test_references_are_valid_indexes_and_plan_is_deterministic(plan):
    assert all(0 <= c["account"] < 100 for c in plan["contacts"])
    assert all(0 <= o["account"] < 100 for o in plan["opportunities"])
    assert seed.build_plan(seed=7, today=TODAY) == plan
    assert seed.build_plan(seed=8, today=TODAY) != plan


def test_dry_run_never_connects(monkeypatch, capsys):
    monkeypatch.setattr(seed, "get_sf", lambda: pytest.fail("dry run must not connect"))
    seed.main(argv=["--dry-run"])
    assert "nothing is connected" in capsys.readouterr().out


def test_declining_writes_nothing(monkeypatch):
    sf = FakeSF()
    monkeypatch.setattr(seed, "get_sf", lambda: sf)
    with pytest.raises(SystemExit, match="nothing written"):
        seed.main(ask=lambda _: "no", argv=[])
    assert sf.log == []


def test_confirmed_run_inserts_parents_before_children_and_maps_ids(monkeypatch):
    sf = FakeSF()
    monkeypatch.setattr(seed, "get_sf", lambda: sf)
    seed.main(ask=lambda _: "yes", argv=[])
    order = [obj for op, obj, _ in sf.log if op == "insert"]
    assert order == ["Account", "Contact", "Lead", "Opportunity", "Task"]
    rows = {obj: r for _, obj, r in sf.log}
    assert rows["Contact"][0]["AccountId"].startswith("Account")
    assert "account" not in rows["Contact"][0]
    assert rows["Task"][0]["WhatId"].startswith("Opportunity")


def test_a_failed_batch_stops_the_run_and_points_to_cleanup(monkeypatch):
    sf = FakeSF(fail={"Contact"})
    monkeypatch.setattr(seed, "get_sf", lambda: sf)
    with pytest.raises(SystemExit, match="cleanup_pipeline_data"):
        seed.main(ask=lambda _: "yes", argv=[])
    assert [obj for op, obj, _ in sf.log if op == "insert"] == ["Account", "Contact"]  # nothing after the failure


def test_cleanup_only_targets_markers_and_deletes_children_first(monkeypatch):
    sf = FakeSF(existing={"Task": ["t1"], "Opportunity": ["o1", "o2"], "Contact": ["c1"], "Lead": ["l1"], "Account": ["a1"]})
    monkeypatch.setattr(cleanup, "get_sf", lambda: sf)
    cleanup.main(ask=lambda _: "yes")
    queries = [q for op, _, q in sf.log if op == "query"]
    assert all("'SR %'" in q or "sr-seed.example.com" in q for q in queries)
    assert [obj for op, obj, _ in sf.log if op == "delete"] == ["Task", "Opportunity", "Contact", "Lead", "Account"]


def test_cleanup_declined_or_empty_deletes_nothing(monkeypatch, capsys):
    sf = FakeSF(existing={"Account": ["a1"]})
    monkeypatch.setattr(cleanup, "get_sf", lambda: sf)
    with pytest.raises(SystemExit, match="nothing deleted"):
        cleanup.main(ask=lambda _: "nope")
    assert not [e for e in sf.log if e[0] == "delete"]
    empty = FakeSF()
    monkeypatch.setattr(cleanup, "get_sf", lambda: empty)
    cleanup.main(ask=lambda _: pytest.fail("should not ask"))
    assert "Nothing to delete" in capsys.readouterr().out
