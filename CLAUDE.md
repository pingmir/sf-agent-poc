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
## UI (ui/, Next.js 16, Sales Rocket)
- Demo Mode is the default (`NEXT_PUBLIC_DEMO_MODE` != "false", see `ui/src/lib/config.ts`): typed fixtures in `ui/src/lib/mock-data.ts`, no network, no Salesforce, no LLM calls.
- Business rules (order gates, file limits, record validation) live in `ui/src/lib/*.ts` as pure functions with vitest tests. Components only render.
- UI state lives in `ui/src/store/useWorkspaceStore.ts` (Zustand). Never read or commit `ui/.env.local`.
- Live mode (`NEXT_PUBLIC_DEMO_MODE=false`): server-only Salesforce REST client in `ui/src/lib/salesforce/`. Reads go through `createReadonlyClient()`; the only writes are `uploadContentVersion()`, `createSalesforceRecord()` (Quick Create) and `callOrderCommand()` (Apex REST order step). Each needs `confirmed === true` (the user's click); the two new ones also need an `Idempotency-Key` header. `ui/src/lib/salesforce/write-sites.test.ts` enforces this.
- Verify before proposing a commit: `pnpm --dir ui exec tsc --noEmit && pnpm --dir ui lint && pnpm --dir ui test && pnpm --dir ui build`.
