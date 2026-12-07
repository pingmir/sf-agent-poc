import json
from types import SimpleNamespace

import pytest

from src import sf_client

HINT = "sf org login web --alias dev-org"
TOKEN = "SECRET-TOKEN-123"
DISPLAY = {"status": 0, "result": {"instanceUrl": "https://x.my.salesforce.com"}}
SHOW = {"status": 0, "result": {"accessToken": TOKEN}}


def _proc(payload, returncode=0):
    out = payload if isinstance(payload, str) else json.dumps(payload)
    return SimpleNamespace(stdout=out, returncode=returncode)


def _fake_run(calls, display=DISPLAY, show=SHOW, returncode=0):
    def run(cmd, **kwargs):
        calls.append(cmd)
        return _proc(show if "show-access-token" in cmd else display, returncode)
    return run


@pytest.fixture(autouse=True)
def _cli_present(monkeypatch):
    monkeypatch.setattr(sf_client.shutil, "which", lambda _: "sf")


def test_missing_cli(monkeypatch):
    monkeypatch.setattr(sf_client.shutil, "which", lambda _: None)
    with pytest.raises(RuntimeError, match=HINT):
        sf_client.get_sf()


def test_happy_path_and_flags(monkeypatch):
    calls = []
    monkeypatch.setattr(sf_client.subprocess, "run", _fake_run(calls))
    monkeypatch.setattr(sf_client, "Salesforce", lambda **kw: kw)
    out = sf_client.get_sf()
    assert out == {"instance_url": "https://x.my.salesforce.com", "session_id": TOKEN}
    assert len(calls) == 2
    for cmd in calls:
        assert cmd[-3:] == ["--target-org", "dev-org", "--json"]
    assert ["org", "display"] == calls[0][1:3]
    assert ["org", "auth", "show-access-token"] == calls[1][1:4]


def test_fresh_session_every_call(monkeypatch):
    calls = []
    monkeypatch.setattr(sf_client.subprocess, "run", _fake_run(calls))
    monkeypatch.setattr(sf_client, "Salesforce", lambda **kw: kw)
    sf_client.get_sf()
    sf_client.get_sf()
    assert len(calls) == 4


def test_nonzero_exit(monkeypatch):
    monkeypatch.setattr(sf_client.subprocess, "run", _fake_run([], returncode=1))
    with pytest.raises(RuntimeError, match=HINT):
        sf_client.get_sf()


def test_bad_json(monkeypatch):
    monkeypatch.setattr(sf_client.subprocess, "run", lambda *a, **k: _proc("not json"))
    with pytest.raises(RuntimeError, match=HINT):
        sf_client.get_sf()


def test_missing_keys(monkeypatch):
    monkeypatch.setattr(
        sf_client.subprocess, "run", _fake_run([], display={"result": {}}, show={"result": {}})
    )
    with pytest.raises(RuntimeError, match=HINT):
        sf_client.get_sf()


def test_token_never_in_error(monkeypatch):
    # CLI fails but its output contains the token: it must not leak into the error
    monkeypatch.setattr(
        sf_client.subprocess, "run", lambda *a, **k: _proc(f"boom {TOKEN}", returncode=1)
    )
    with pytest.raises(RuntimeError) as exc:
        sf_client.get_sf()
    assert TOKEN not in str(exc.value)
    assert exc.value.__cause__ is None


def test_no_password_fallback(monkeypatch):
    monkeypatch.setenv("SF_USERNAME", "u")
    monkeypatch.setenv("SF_PASSWORD", "p")
    monkeypatch.setenv("SF_TOKEN", "t")
    seen = {}
    monkeypatch.setattr(sf_client.subprocess, "run", _fake_run([], returncode=1))
    monkeypatch.setattr(sf_client, "Salesforce", lambda **kw: seen.update(kw))
    with pytest.raises(RuntimeError):
        sf_client.get_sf()
    assert seen == {}
