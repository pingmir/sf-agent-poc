"""Structural checks that make CLAUDE.md's write rule a CI check:
Salesforce writes exist only in approved places, and the write-capable client (get_sf)
is obtained only there. Everything else must use get_sf_readonly().
"""
import ast
from pathlib import Path

import pytest

from src import uc1_soql_agent, uc2_account360, uc3_notes_to_crm, uc4_order_validation

ROOT = Path(__file__).resolve().parent.parent
WRITE_ATTRS = {"create", "update", "delete", "upsert", "insert", "undelete",
               "bulk", "bulk2", "apexecute", "mdapi", "toolingexecute"}
# (file, enclosing function). Adding a new write site is a deliberate review point:
# it must sit behind an approval (LangGraph interrupt() or an explicit typed confirmation).
APPROVED_WRITE_SITES = {
    ("src/uc3_notes_to_crm.py", "write"),        # behind interrupt() + approved is True
    ("scripts/seed_sample_data.py", "main"),     # behind a typed 'yes' confirmation
    ("scripts/seed_pipeline_data.py", "main"),   # behind a typed 'yes' confirmation (and --dry-run never connects)
    ("scripts/cleanup_pipeline_data.py", "main"),  # behind a typed 'yes' confirmation, markers only
    ("scripts/reset_pipeline_data.py", "main"),  # behind a typed 'yes'; restores/deletes marked records only
}


def _enclosing_functions(tree):
    parents = {}
    for node in ast.walk(tree):
        for child in ast.iter_child_nodes(node):
            parents[child] = node

    def name_of(node):
        while node in parents:
            node = parents[node]
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                return node.name
        return "<module>"

    return name_of


def _python_files():
    return sorted(list((ROOT / "src").glob("*.py")) + list((ROOT / "scripts").glob("*.py")))


def test_write_calls_exist_only_in_approved_sites():
    found = set()
    for path in _python_files():
        tree = ast.parse(path.read_text(encoding="utf-8"))
        name_of = _enclosing_functions(tree)
        for node in ast.walk(tree):
            if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)):
                continue
            is_write = node.func.attr in WRITE_ATTRS
            is_non_get = node.func.attr == "restful" and any(
                k.arg == "method" and not (isinstance(k.value, ast.Constant) and k.value.value == "GET")
                for k in node.keywords
            )
            if is_write or is_non_get:
                found.add((path.relative_to(ROOT).as_posix(), name_of(node)))
    unexpected = found - APPROVED_WRITE_SITES
    assert not unexpected, (
        f"Salesforce write-style calls outside approved sites: {sorted(unexpected)}. "
        "Put them behind an approval and add them to APPROVED_WRITE_SITES (if it is a plain "
        "dict.update(), use a different form)."
    )
    assert found == APPROVED_WRITE_SITES, "an approved write site disappeared; update the allowlist"


@pytest.mark.parametrize("module", [uc1_soql_agent, uc2_account360, uc4_order_validation],
                         ids=lambda m: m.__name__)
def test_read_only_agents_do_not_import_the_full_client(module):
    assert hasattr(module, "get_sf_readonly")
    assert not hasattr(module, "get_sf")


def test_uc3_full_client_is_obtained_only_in_write():
    path = ROOT / "src" / "uc3_notes_to_crm.py"
    tree = ast.parse(path.read_text(encoding="utf-8"))
    name_of = _enclosing_functions(tree)
    uses = {name_of(n) for n in ast.walk(tree) if isinstance(n, ast.Name) and n.id == "get_sf"}
    assert uses == {"write"}, f"get_sf must be used only in `write`, found in: {sorted(uses)}"


def test_scripts_that_only_read_use_the_readonly_client():
    text = (ROOT / "scripts" / "check_env.py").read_text(encoding="utf-8")
    assert "get_sf_readonly" in text and "get_sf()" not in text
