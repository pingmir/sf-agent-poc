import re

SF_ID = re.compile(r"^[a-zA-Z0-9]{15,18}$")

def is_safe_select(q: str) -> bool:
    q = q.strip()
    return bool(re.match(r"(?i)^select\b", q)) and ";" not in q

def with_limit(q: str, default: int = 50) -> str:
    q = q.strip()
    return q if re.search(r"(?i)\blimit\s+\d+", q) else f"{q} LIMIT {default}"

def is_sf_id(value: str) -> bool:
    return bool(SF_ID.fullmatch(value or ""))

def sentence_count(text: str) -> int:
    parts = re.split(r"(?<=[.!?])\s+", (text or "").strip())
    return len([p for p in parts if p])
