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