from src.guards import is_safe_select, with_limit, is_sf_id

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
