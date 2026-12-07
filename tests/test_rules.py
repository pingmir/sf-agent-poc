from src.rules import find_issues, decide, proposal_errors

ITEM = {"Product2": {"Name": "Widget", "IsActive": True}, "Quantity": 2, "UnitPrice": 10}
ORDER = {"BillingStreet": "1 Main St", "TotalAmount": 20}

def test_clean_order_approved():
    assert decide(find_issues(ORDER, [ITEM])) == "approve"

def test_inactive_product_rejected():
    bad = {**ITEM, "Product2": {"Name": "Old", "IsActive": False}}
    assert decide(find_issues(ORDER, [bad])) == "reject"

def test_large_amount_goes_to_review():
    assert decide(find_issues({**ORDER, "TotalAmount": 60_000}, [ITEM])) == "review"

STAGES = {"Qualification", "Negotiation/Review"}
PROP = {"stage": "Negotiation/Review", "amount": 65000.0, "next_step": "Send contract", "task_subject": "Follow up"}

def test_valid_proposal_has_no_errors():
    assert proposal_errors(PROP, STAGES) == []
    assert proposal_errors({"task_subject": "Follow up"}, STAGES) == []

def test_proposal_unknown_stage():
    assert proposal_errors({**PROP, "stage": "Bogus"}, STAGES) == ["Unknown stage: Bogus"]

def test_proposal_non_positive_amount():
    assert proposal_errors({**PROP, "amount": 0}, STAGES) == ["Amount must be positive"]
    assert proposal_errors({**PROP, "amount": -5}, STAGES) == ["Amount must be positive"]

def test_proposal_text_limits():
    assert proposal_errors({**PROP, "next_step": "x" * 256}, STAGES) == ["Next step too long"]
    assert proposal_errors({**PROP, "task_subject": "x" * 256}, STAGES) == ["Task subject too long"]

def test_proposal_requires_subject():
    assert proposal_errors({**PROP, "task_subject": "   "}, STAGES) == ["Task subject required"]
    assert proposal_errors({k: v for k, v in PROP.items() if k != "task_subject"}, STAGES) == ["Task subject required"]
