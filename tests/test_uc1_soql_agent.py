import json

import pytest
from simple_salesforce.exceptions import SalesforceMalformedRequest

from src import uc1_soql_agent as uc1


class FakeSF:
    def __init__(self, records=None, describe=None, error=None):
        self.records = records or []
        self.describe = describe or {}
        self.error = error
        self.queries, self.paths = [], []

    def query(self, q):
        self.queries.append(q)
        if self.error:
            raise self.error
        return {"totalSize": len(self.records), "records": self.records}

    def restful(self, path, **kw):
        self.paths.append(path)
        return self.describe


@pytest.fixture
def sf(monkeypatch):
    fake = FakeSF()
    calls = []
    monkeypatch.setattr(uc1, "get_sf_readonly", lambda: calls.append(1) or fake)
    fake.factory_calls = calls
    return fake


def _soql(q):
    return uc1.run_soql.invoke({"query": q})


@pytest.mark.parametrize(
    "q",
    [
        "DELETE FROM Account",
        "UPDATE Account SET Name='x'",
        "INSERT INTO Account (Name) VALUES ('x')",
        "SELECT Id FROM Account; DELETE FROM Account",
        "  ",
        "",
    ],
)
def test_rejects_non_select_without_touching_org(sf, q):
    out = _soql(q)
    assert out.startswith("Rejected")
    assert sf.queries == []
    assert sf.factory_calls == []  # no session was even created


def test_select_is_case_insensitive_and_gets_default_limit(sf):
    out = json.loads(_soql("  select Id from Account "))
    assert sf.queries == ["select Id from Account LIMIT 50"]
    assert out["soql"] == "select Id from Account LIMIT 50"


def test_existing_limit_is_kept(sf):
    _soql("SELECT Id FROM Account LIMIT 7")
    assert sf.queries == ["SELECT Id FROM Account LIMIT 7"]


def test_attributes_stripped_recursively(sf):
    sf.records = [
        {"attributes": {"type": "Opportunity"}, "Id": "1",
         "Account": {"attributes": {"type": "Account"}, "Name": "Acme"}}
    ]
    out = json.loads(_soql("SELECT Id, Account.Name FROM Opportunity"))
    assert out["records"] == [{"Id": "1", "Account": {"Name": "Acme"}}]
    assert out["totalSize"] == 1 and out["truncated"] is False


def test_rows_capped(sf):
    sf.records = [{"attributes": {}, "Id": str(i)} for i in range(uc1._MAX_ROWS + 5)]
    out = json.loads(_soql("SELECT Id FROM Account"))
    assert out["returned"] == uc1._MAX_ROWS
    assert out["truncated"] is True
    assert len(out["records"]) == uc1._MAX_ROWS


def test_salesforce_error_returned_as_string(sf):
    sf.error = SalesforceMalformedRequest("u", 400, "q", "bad field")
    out = _soql("SELECT Nope FROM Account")
    assert out.startswith("Salesforce error") and "SELECT Nope FROM Account LIMIT 50" in out


@pytest.mark.parametrize("name", ["", "Account/../x", "Account; DROP", "1Account", "a b", "../../query"])
def test_describe_rejects_bad_names(sf, name):
    out = uc1.describe_object.invoke({"name": name})
    assert out.startswith("Rejected")
    assert sf.paths == [] and sf.factory_calls == []


def test_describe_returns_compact_fields(sf):
    sf.describe = {
        "name": "Opportunity",
        "fields": [
            {"name": "StageName", "type": "picklist", "label": "Stage",
             "picklistValues": [{"value": "Won", "active": True}, {"value": "Old", "active": False}]},
            {"name": "AccountId", "type": "reference", "label": "Account ID", "referenceTo": ["Account"]},
        ],
    }
    out = json.loads(uc1.describe_object.invoke({"name": "Opportunity"}))
    assert sf.paths == ["sobjects/Opportunity/describe"]
    assert out["fields"][0]["picklist"] == ["Won"]
    assert out["fields"][1]["referenceTo"] == ["Account"]


def test_build_agent_wiring(monkeypatch):
    seen = {}
    monkeypatch.setattr(uc1, "create_agent", lambda *a, **k: seen.update(a=a, k=k) or "agent")
    assert uc1.build_agent() == "agent"
    model, tools = seen["a"]
    assert model == "anthropic:claude-sonnet-5-5"
    assert {t.name for t in tools} == {"describe_object", "run_soql"}
    prompt = seen["k"]["system_prompt"]
    assert "describe_object" in prompt and "SOQL" in prompt
