import json

import pytest
from simple_salesforce.exceptions import SalesforceMalformedRequest

from src import uc2_account360 as uc2

ID15 = "0015g00000ABCDE"
ID18 = "0015g00000ABCDEAAA"
ID_TOOLS = [uc2.get_contacts, uc2.get_open_opps, uc2.get_cases]
BAD_IDS = [
    "", "abc", "0015g00000ABCD",              # empty, short, 14 chars
    "0015g00000ABCDEAAAA",                    # 19 chars
    "0015g00000ABCDE' OR Name != '",          # injection attempt
    "0015g00000ABCDE;", "0015g00000ABCDE\n",  # punctuation, trailing newline
    " 0015g00000ABCDE", "0015g00000ABC-E",
]


class FakeSF:
    def __init__(self, records=None, error=None):
        self.records, self.error, self.queries = records or [], error, []

    def query(self, q):
        self.queries.append(q)
        if self.error:
            raise self.error
        return {"totalSize": len(self.records), "records": self.records}


@pytest.fixture
def sf(monkeypatch):
    fake, calls = FakeSF(), []
    monkeypatch.setattr(uc2, "get_sf_readonly", lambda: calls.append(1) or fake)
    fake.factory_calls = calls
    return fake


@pytest.mark.parametrize("t", ID_TOOLS, ids=lambda t: t.name)
@pytest.mark.parametrize("bad", BAD_IDS)
def test_id_tools_reject_bad_ids_without_touching_org(sf, t, bad):
    out = t.invoke({"account_id": bad})
    assert out.startswith("Rejected")
    assert sf.queries == [] and sf.factory_calls == []


@pytest.mark.parametrize("t", ID_TOOLS, ids=lambda t: t.name)
@pytest.mark.parametrize("good", [ID15, ID18])
def test_valid_id_is_used_in_soql(sf, t, good):
    t.invoke({"account_id": good})
    assert len(sf.queries) == 1
    assert f"AccountId = '{good}'" in sf.queries[0]


def test_opps_and_cases_only_open(sf):
    uc2.get_open_opps.invoke({"account_id": ID15})
    uc2.get_cases.invoke({"account_id": ID15})
    assert len(sf.queries) == 2
    assert all("IsClosed = false" in q and "LIMIT" in q for q in sf.queries)


def test_find_account_escapes_pattern(sf):
    uc2.find_account.invoke({"name": "O'Brien_%"})
    assert "LIKE '%O\\'Brien\\_\\%%'" in sf.queries[0]


@pytest.mark.parametrize("name", ["", "   ", "x" * 81, "bad\nname", "a;b"])
def test_find_account_rejects_bad_names(sf, name):
    assert uc2.find_account.invoke({"name": name}).startswith("Rejected")
    assert sf.queries == [] and sf.factory_calls == []


def test_attributes_stripped_recursively(sf):
    sf.records = [{"attributes": {"type": "Account"}, "Id": "1",
                   "Owner": {"attributes": {"type": "User"}, "Name": "Mir"}}]
    out = json.loads(uc2.find_account.invoke({"name": "Acme"}))
    assert out["records"] == [{"Id": "1", "Owner": {"Name": "Mir"}}]


def test_salesforce_error_returned_as_string(sf):
    sf.error = SalesforceMalformedRequest("u", 400, "q", "bad")
    out = uc2.get_contacts.invoke({"account_id": ID15})
    assert out.startswith("Salesforce error") and ID15 in out


def _report(**kw):
    base = dict(overview="o", key_contacts=[], open_deals=[], support_issues=[], next_actions=[])
    return uc2.Report(**{**base, **kw})


def test_next_actions_capped_at_three():
    assert _report(next_actions=list("abcde")).next_actions == ["a", "b", "c"]


def test_render_sections_in_order_with_empty_fallback():
    text = uc2.render(_report(key_contacts=["Jane, CFO"]))
    heads = [l for l in text.splitlines() if l.startswith("## ")]
    assert heads == ["## Overview", "## Key contacts", "## Open deals",
                     "## Support issues", "## Next actions"]
    assert "- Jane, CFO" in text and "- None found" in text


def test_build_agent_wiring(monkeypatch):
    seen = {}
    monkeypatch.setattr(uc2, "create_agent", lambda *a, **k: seen.update(a=a, k=k) or "agent")
    assert uc2.build_agent() == "agent"
    model, tools = seen["a"]
    assert model == "anthropic:claude-sonnet-5-5"
    assert {t.name for t in tools} == {"find_account", "get_contacts", "get_open_opps", "get_cases"}
    assert seen["k"]["response_format"] is uc2.Report
    assert "ONLY" in seen["k"]["system_prompt"]
