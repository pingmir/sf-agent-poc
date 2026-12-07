# Project rules
LangChain + LangGraph agents on Salesforce (sales, orders). Python 3.14, simple-salesforce.
Salesforce auth is the sf CLI OAuth login (`sf org login web --alias dev-org`); no SF_* credentials in .env.
Read paths use `get_sf_readonly()`; the write-capable `get_sf()` is only for a write node behind an approval.

## How to work (always)
- Investigate first. Report findings before proposing changes.
- Show the plan and the diff. Do NOT edit files or run write commands until I approve.
- Never read, print or commit .env or any secret.
- Salesforce access is read-only. Any write (create, update, delete) must sit behind
  a LangGraph interrupt() approval node, and you must tell me before running it.
- Keep business rules in plain Python (src/rules.py, src/guards.py). The LLM explains, it does not decide.

## Git
- Never commit to main. Branch: feature/<name>. Commit prefixes: feat, fix, chore, docs, test.
- Open PRs with gh. Merge with --squash --delete-branch, only after I approve.

## Quality
- Add or update pytest tests for every rule or guard. Run pytest before proposing a commit.
- Technical, dense explanations. Cite file:line.
- Visual docs: docs/images/. Update the images when a use case changes.