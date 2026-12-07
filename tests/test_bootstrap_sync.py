"""Guard against bootstrap.ps1 / bootstrap.sh drifting from the files they generate.

Re-running bootstrap in an empty folder must produce the same project that is committed.
If this fails, update the embedded template in BOTH scripts to match the repo file.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ALLOWED_DIFFERENCES = {".vscode/settings.json"}  # interpreter path differs per platform


def _norm(s: str) -> str:
    return s.replace("\r\n", "\n").rstrip("\n")


def _templates(script: str, start_re: str, end: str) -> dict[str, str]:
    lines = _norm((ROOT / script).read_text(encoding="utf-8")).split("\n")
    out, i = {}, 0
    while i < len(lines):
        m = re.match(start_re, lines[i])
        if m:
            j = i + 1
            while lines[j] != end:
                j += 1
            out[m.group(1).replace("\\", "/")] = "\n".join(lines[i + 1:j])
            i = j
        i += 1
    return out


SH = _templates("bootstrap.sh", r"^w (\S+) <<'EOF'$", "EOF")
PS = _templates("bootstrap.ps1", r"""^W "([^"]+)" @'$""", "'@")


def test_templates_were_found():
    assert len(SH) >= 15 and len(PS) >= 15


def test_both_scripts_embed_the_same_files():
    assert set(SH) == set(PS)


def test_templates_match_repo_files():
    drifted = []
    for name, scripts in (("bootstrap.sh", SH), ("bootstrap.ps1", PS)):
        for path, body in scripts.items():
            if path in ALLOWED_DIFFERENCES:
                continue
            if _norm(body) != _norm((ROOT / path).read_text(encoding="utf-8")):
                drifted.append(f"{name}: {path}")
    assert not drifted, (
        "bootstrap templates drifted from repo files; update them in both scripts: " + ", ".join(drifted)
    )


def test_security_relevant_templates_are_current():
    for scripts in (SH, PS):
        assert ".env.*" in scripts[".gitignore"].split("\n")
        assert "SF_ID.fullmatch" in scripts["src/guards.py"]
        assert "def proposal_errors" in scripts["src/rules.py"]
