AMOUNT_REVIEW_LIMIT = 50_000
HARD = {"NO_ITEMS", "INACTIVE_PRODUCT", "BAD_QTY_PRICE", "NO_BILLING"}

def find_issues(order: dict, items: list[dict]) -> list[tuple[str, str]]:
    issues = []
    if not items:
        issues.append(("NO_ITEMS", "Order has no line items"))
    for i in items:
        name = i["Product2"]["Name"]
        if not i["Product2"]["IsActive"]:
            issues.append(("INACTIVE_PRODUCT", f"Inactive product: {name}"))
        if i["Quantity"] <= 0 or i["UnitPrice"] <= 0:
            issues.append(("BAD_QTY_PRICE", f"Bad quantity or price: {name}"))
    if not order.get("BillingStreet"):
        issues.append(("NO_BILLING", "Missing billing address"))
    if (order.get("TotalAmount") or 0) > AMOUNT_REVIEW_LIMIT:
        issues.append(("OVER_LIMIT", "Amount above review limit"))
    return issues

def decide(issues: list[tuple[str, str]]) -> str:
    codes = {c for c, _ in issues}
    if codes & HARD:
        return "reject"
    return "review" if codes else "approve"

MAX_TEXT = 255

def proposal_errors(p: dict, allowed_stages: set[str]) -> list[str]:
    errs = []
    if p.get("stage") is not None and p["stage"] not in allowed_stages:
        errs.append(f"Unknown stage: {p['stage']}")
    if p.get("amount") is not None and p["amount"] <= 0:
        errs.append("Amount must be positive")
    if len(p.get("next_step") or "") > MAX_TEXT:
        errs.append("Next step too long")
    subject = (p.get("task_subject") or "").strip()
    if not subject:
        errs.append("Task subject required")
    elif len(subject) > MAX_TEXT:
        errs.append("Task subject too long")
    return errs
