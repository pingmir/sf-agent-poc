import re

SF_ID = re.compile(r"^[a-zA-Z0-9]{15,18}$")

MAX_LIMIT = 2000  # Salesforce returns at most 2000 records per query batch

_LITERAL = re.compile(r"'(?:\\.|[^'\\])*'")
_LOCKING = re.compile(r"(?i)\bfor\s+(update|view|reference)\b")
_LIMIT = re.compile(r"(?i)\blimit\s+(\d+)")


def _mask(q: str) -> str:
    """Blank out string literals (same length) so keywords inside them are ignored."""
    return _LITERAL.sub(lambda m: "'" + "_" * (len(m.group()) - 2) + "'", q)


def is_safe_select(q: str) -> bool:
    q = q.strip()
    return (
        bool(re.match(r"(?i)^select\b", q))
        and ";" not in q
        and not _LOCKING.search(_mask(q))  # FOR UPDATE locks rows; FOR VIEW/REFERENCE touch tracking
    )


def with_limit(q: str, default: int = 50) -> str:
    """Add LIMIT <default> if the outer query has none; clamp an existing one to MAX_LIMIT."""
    q = q.strip()
    masked = _mask(q)
    for m in _LIMIT.finditer(masked):
        if masked[: m.start()].count("(") == masked[: m.start()].count(")"):  # outer query only
            if int(m.group(1)) <= MAX_LIMIT:
                return q
            return q[: m.start(1)] + str(MAX_LIMIT) + q[m.end(1):]
    return f"{q} LIMIT {default}"


def is_sf_id(value: str) -> bool:
    return bool(SF_ID.fullmatch(value or ""))


def sentence_count(text: str) -> int:
    parts = re.split(r"(?<=[.!?])\s+", (text or "").strip())
    return len([p for p in parts if p])
