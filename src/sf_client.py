import json
import os
import shutil
import subprocess

from simple_salesforce import Salesforce

_DEFAULT_ORG = "dev-org"
# Alias of the sf CLI login to use. Override per machine with SF_ORG_ALIAS (env var or shell), not in git.
_ORG = os.environ.get("SF_ORG_ALIAS", "").strip() or _DEFAULT_ORG
_HINT = f"run: sf org login web --alias {_ORG}"


def _sf_json(*args: str) -> dict:
    sf_cli = shutil.which("sf")
    if not sf_cli:
        raise RuntimeError(f"Salesforce CLI ('sf') not found on PATH; install it, then {_HINT}")
    try:
        proc = subprocess.run(
            [sf_cli, *args, "--target-org", _ORG, "--json"],
            capture_output=True, text=True, timeout=60,
        )
        if proc.returncode != 0:
            raise ValueError
        return json.loads(proc.stdout)["result"]
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError):
        # fixed message, no chaining: never surface CLI output (may contain the token)
        raise RuntimeError(f"Could not get a Salesforce session from the sf CLI; {_HINT}") from None


def get_sf() -> Salesforce:
    """Fresh OAuth session from the Salesforce CLI login (dev-org) on every call.

    No username/password fallback. The token stays in memory only.
    Callers must only run read queries.
    """
    try:
        url = _sf_json("org", "display")["instanceUrl"]
        token = _sf_json("org", "auth", "show-access-token")["accessToken"]
    except (KeyError, TypeError):
        raise RuntimeError(f"Could not get a Salesforce session from the sf CLI; {_HINT}") from None
    return Salesforce(instance_url=url, session_id=token)


class ReadOnlySF:
    """Read-only view of a Salesforce session: only query() and GET restful() exist.

    Any other attribute (Account, Opportunity, bulk, apexecute, ...) raises AttributeError, so code
    that only needs to read cannot write by accident. This is an accident guard, not a security
    boundary: the session token itself still carries the user's full permissions.
    """

    __slots__ = ("_sf",)

    def __init__(self, sf):
        self._sf = sf

    def query(self, soql: str):
        return self._sf.query(soql)

    def restful(self, path: str, params=None):
        return self._sf.restful(path, params=params, method="GET")


def get_sf_readonly() -> ReadOnlySF:
    """Fresh read-only session. Use this everywhere except a write node behind an approval."""
    return ReadOnlySF(get_sf())
