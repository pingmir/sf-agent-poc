import importlib
from collections import Counter

import pytest

from scripts import seed_sample_data as seed


class FakeSF:
    sf_instance = "fake.my.salesforce.com"

    def __init__(self):
        self.creates, self.queries = [], []

    def query(self, q):
        self.queries.append(q)
        return {"records": [{"Id": "01s000000000001AAA"}]}

    def __getattr__(self, sobject):
        if not sobject[0].isupper():
            raise AttributeError(sobject)
        outer = self

        class _Creator:
            def create(self, data):
                outer.creates.append((sobject, data))
                return {"id": f"{sobject}{len(outer.creates)}"}

        return _Creator()


@pytest.fixture
def sf(monkeypatch):
    fake = FakeSF()
    monkeypatch.setattr(seed, "get_sf", lambda: fake)
    return fake


def test_import_has_no_side_effects(monkeypatch):
    def boom():
        raise AssertionError("importing the seed module must not touch Salesforce")

    monkeypatch.setattr("src.sf_client.get_sf", boom)
    importlib.reload(seed)  # would raise if module-level code called get_sf()


@pytest.mark.parametrize("answer", ["", "no", "y", "YES", "Yes", "yes please", "  n  "])
def test_anything_but_yes_writes_nothing(sf, answer):
    with pytest.raises(SystemExit) as exc:
        seed.main(ask=lambda prompt: answer)
    assert "nothing written" in str(exc.value)
    assert sf.creates == [] and sf.queries == []


def test_yes_creates_planned_records(sf):
    seed.main(ask=lambda prompt: "yes")
    counts = Counter(name for name, _ in sf.creates)
    assert counts == {"Account": 5, "Contact": 10, "Product2": 3, "PricebookEntry": 3,
                      "Opportunity": 8, "Order": 3, "OrderItem": 3}
    assert sum(counts.values()) == 35
    assert all(d["Name"].startswith("POC ") for n, d in sf.creates if n in ("Account", "Product2", "Opportunity"))


def test_prompt_names_target_org_and_scope(sf):
    seen = []
    with pytest.raises(SystemExit):
        seed.main(ask=lambda prompt: seen.append(prompt) or "no")
    assert "fake.my.salesforce.com" in seen[0] and "35 records" in seen[0]
