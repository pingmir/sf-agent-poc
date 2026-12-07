from src.rules import find_issues, decide

ITEM = {"Product2": {"Name": "Widget", "IsActive": True}, "Quantity": 2, "UnitPrice": 10}
ORDER = {"BillingStreet": "1 Main St", "TotalAmount": 20}

def test_clean_order_approved():
    assert decide(find_issues(ORDER, [ITEM])) == "approve"

def test_inactive_product_rejected():
    bad = {**ITEM, "Product2": {"Name": "Old", "IsActive": False}}
    assert decide(find_issues(ORDER, [bad])) == "reject"

def test_large_amount_goes_to_review():
    assert decide(find_issues({**ORDER, "TotalAmount": 60_000}, [ITEM])) == "review"