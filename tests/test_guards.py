import pytest

from src.guards import MAX_LIMIT, is_safe_select, with_limit, is_sf_id, sentence_count

def test_select_ok():
    assert is_safe_select("SELECT Id FROM Account")

def test_blocks_dml_and_multi():
    assert not is_safe_select("DELETE FROM Account")
    assert not is_safe_select("SELECT Id FROM Account; SELECT Id FROM Contact")

def test_limit_added():
    assert with_limit("SELECT Id FROM Account").endswith("LIMIT 50")
    assert with_limit("SELECT Id FROM Account LIMIT 5").endswith("LIMIT 5")

def test_sf_id():
    assert is_sf_id("001000000000001AAA")
    assert not is_sf_id("x' OR Name != '")

def test_sf_id_rejects_trailing_newline_and_whitespace():
    assert not is_sf_id("001000000000001AAA\n")
    assert not is_sf_id(" 001000000000001AAA")
    assert not is_sf_id("")
    assert not is_sf_id(None)

def test_sentence_count():
    assert sentence_count("") == 0
    assert sentence_count(None) == 0
    assert sentence_count("One sentence.") == 1
    assert sentence_count("First. Second!") == 2
    assert sentence_count("One. Two? Three.") == 3
    assert sentence_count("Total $54,000.50 exceeds the limit.") == 1


@pytest.mark.parametrize("q", [
    "SELECT Id FROM Account FOR UPDATE",
    "select id from account for update",
    "SELECT Id FROM Account\nFOR   VIEW",
    "SELECT Id FROM Account LIMIT 5 FOR REFERENCE",
    "SELECT Id FROM Account FOR UPDATE ALL ROWS",
])
def test_blocks_locking_and_tracking_clauses(q):
    assert not is_safe_select(q)


def test_for_keyword_inside_string_literal_is_allowed():
    assert is_safe_select("SELECT Id FROM Account WHERE Name = 'wait for update'")
    assert is_safe_select("SELECT Id FROM Account WHERE Name = 'O\\'Brien for view'")


def test_limit_is_clamped_to_max():
    assert with_limit("SELECT Id FROM Account LIMIT 100000") == f"SELECT Id FROM Account LIMIT {MAX_LIMIT}"
    assert with_limit(f"SELECT Id FROM Account LIMIT {MAX_LIMIT + 1}").endswith(f"LIMIT {MAX_LIMIT}")
    assert with_limit(f"SELECT Id FROM Account LIMIT {MAX_LIMIT}").endswith(f"LIMIT {MAX_LIMIT}")
    assert with_limit("SELECT Id FROM Account LIMIT 7").endswith("LIMIT 7")
    assert with_limit("select id from account limit 5000 offset 10") == f"select id from account limit {MAX_LIMIT} offset 10"


def test_limit_inside_string_literal_is_ignored():
    q = "SELECT Id FROM Account WHERE Name = 'limit 5'"
    assert with_limit(q) == q + " LIMIT 50"
    big = "SELECT Id FROM Account WHERE Name = 'limit 99999'"
    assert with_limit(big) == big + " LIMIT 50"  # literal is not rewritten
    esc = "SELECT Id FROM Account WHERE Name = 'O\\'Brien limit 5'"
    assert with_limit(esc) == esc + " LIMIT 50"


def test_subquery_limit_does_not_count_as_outer_limit():
    q = "SELECT Id, (SELECT Id FROM Contacts LIMIT 5) FROM Account"
    assert with_limit(q) == q + " LIMIT 50"
    assert with_limit(q + " LIMIT 99999").endswith(f"LIMIT {MAX_LIMIT}")
    assert "LIMIT 5)" in with_limit(q + " LIMIT 99999")  # subquery limit untouched
