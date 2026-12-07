# Use cases: text diagrams

Text versions of the images in `docs/images/`. They describe the code on `main`. When a use case
changes, update this file and the matching image (see CLAUDE.md).

Legend: `ro` = `get_sf_readonly()` (query and GET only); `rw` = `get_sf()` (write-capable, used only in an approved write node).

## 1. Natural language to SOQL  (`src/uc1_soql_agent.py`)
```
question
   |
   v
create_agent(claude-sonnet-5-5) <------------------+
   |-- describe_object(name) --> ro.restful GET sobjects/<name>/describe   (name regex-checked)
   |-- run_soql(query)                                                      |
   |       is_safe_select  --reject--> "Rejected: ..." string ---------------+
   |       with_limit (default 50, max 2000)
   |       ro.query --> rows (max 200, attributes stripped)
   v
answer + the exact SOQL used
```
Guards: single SELECT only, no `;`, no FOR UPDATE/VIEW/REFERENCE. Tests: `tests/test_uc1_soql_agent.py`, `tests/test_guards.py`.

## 2. Account 360 summary  (`src/uc2_account360.py`)
```
"account 360 for <name>"
   |
   v
create_agent(response_format=Report)
   |-- find_account(name)              LIKE search, escaped, LIMIT 10
   |-- get_contacts(account_id)   \
   |-- get_open_opps(account_id)   >  is_sf_id(account_id) or "Rejected"
   |-- get_cases(account_id)      /   (open opportunities, open cases only)
   v
Report: overview, key_contacts, open_deals, support_issues, next_actions (max 3)
   v
render() -> markdown, fixed section order
```
All reads go through `ro.query` after `is_safe_select` and `with_limit`. Tests: `tests/test_uc2_account360.py`.

## 3. Call notes to CRM update  (`src/uc3_notes_to_crm.py`)
```
START
  |
  v
extract: is_sf_id(opp_id) -> ro reads (Opportunity row, stage picklist)
         -> LLM fills Proposal -> proposal_errors (rules.py)
  |-- errors / not found ------------------------------> END (no prompt, no write)
  v
approve: interrupt(proposal + exact update + task)
  |-- resume is not literally True ---------------------> END (nothing written, no rw client)
  v
write:   approved is True? is_sf_id again -> rw client
         Opportunity.update, then Task.create -------> END
```
The only Salesforce writes in `src/`. Tests: `tests/test_uc3_notes_to_crm.py`, `tests/test_read_only_paths.py`.

## 4. Order validation  (`src/uc4_order_validation.py`)
```
START -> load   : is_sf_id(order_id); ro reads Order + OrderItems (LIMIT 2000)
      -> check  : find_issues(order, items)          rules.py
      -> decide : decide(issues)                     rules.py   (no LLM)
                    |-- approve --\
                    |-- review  ---+--> explain: LLM writes 2 sentences
                    |-- reject  --/         (sentence_count != 2 -> deterministic fallback)
                                             -> END
```
The LLM cannot change the decision. Read-only. Tests: `tests/test_uc4_order_validation.py`, `tests/test_rules.py`.
