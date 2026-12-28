# Sales Rocket: configuration checklist

Everything that must be configured outside the code, grouped by system, in the order to do it. Tick each box as you go.
Variable names only appear here; never paste a secret value into this file, a chat or a commit.

Legend: **Secret** = stored as a secret/sensitive value. **Config** = plain value, safe to expose.

---

## 0. Overview: what talks to what

| System | Used for | Needed in |
|---|---|---|
| Salesforce (dev org) | Sign-in (OAuth), read-only CRM data, file upload | Live mode |
| Google AI Studio (Gemini) | Plan Your Day and Next Best Step | Live mode |
| Upstash Redis | Token-refresh lock, caches (an in-memory fallback exists for local use) | Live mode on Vercel |
| Vercel | Hosting the `ui/` app | Deployed use |
| Local `ui/.env.local` | Same settings for `pnpm dev` | Local use |
| `sf` CLI | Python agents (UC1 to UC4) only, not the UI | Python side |

Demo Mode (`NEXT_PUBLIC_DEMO_MODE` not `false`) needs none of this.

---

## 1. Salesforce

### 1.1 Prerequisites in the org
- [ ] Use a **sandbox or developer org**. Live mode sends field-minimised CRM data to Google Gemini.
- [ ] **Enable Quotes (optional):** Setup → Quote Settings → Enable Quotes → Save. Without it the console still works and shows 0 quotes; quote steps need it.
- [ ] **Record ownership:** the console reads open Opportunities, Leads, Tasks and Orders where `OwnerId` is the signed-in user. If counts show 0, the demo records belong to another user. Either reassign them to your login user, or set `PIPELINE_SCOPE=all` (below).
- [ ] **Pipeline scope (optional):** set `PIPELINE_SCOPE=all` (Config) to show every open opportunity, lead, task, quote and order your user can read, not only the ones you own. Default is `owner`. Salesforce sharing and field security still apply; reads only. Restart or redeploy after changing it.
- [ ] Your user's profile can read Opportunity, Lead, Task, Quote, Order, Account, Contact and ContentVersion.

### 1.2 External Client App (OAuth)
Setup → App Manager / External Client App Manager → New.
- [ ] Name, contact email.
- [ ] **Enable OAuth**.
- [ ] **Callback URLs**, one per line, exact match, no trailing slash:
  - `http://localhost:3000/api/auth/callback/salesforce`
  - `https://<your-project>.vercel.app/api/auth/callback/salesforce` (production host)
  - One line for every other host you sign in from (preview deployments have their own host).
- [ ] **Scopes:** `api`, `refresh_token`, `openid`.
- [ ] **PKCE** enabled; web-server flow.
- [ ] Save, then wait 2 to 10 minutes for propagation.
- [ ] Copy the **Consumer Key** (`AUTH_SALESFORCE_ID`) and **Consumer Secret** (`AUTH_SALESFORCE_SECRET`, **Secret**).
- [ ] Policies: permitted users = all users may self-authorize (or assign your user).

Symptom if wrong: `error=redirect_uri_mismatch` on the Salesforce login page means the callback URL above is missing or differs.

### 1.3 Login host
- [ ] `AUTH_SALESFORCE_ISSUER`: `https://login.salesforce.com` (production or developer org), `https://test.salesforce.com` (sandbox), or your My Domain URL.


### 1.4 Phase 3: Quick Create and Order Command (live writes)
- [ ] **Quick Create** needs no org code. The signed-in user's profile must allow creating the objects (Account, Contact, Lead, Opportunity, Task, Quote, Order, OrderItem). Order Item also needs Orders enabled and a Standard Price Book with entries (the form asks for the Price Book Entry Id, `01u…`).
- [ ] **Order command** needs the Apex REST class. Developer Console, File, New, Apex Class `SalesRocketOrderRest`, paste `docs/sales-rocket/apex/SalesRocketOrderRest.cls`, save. Then Setup, Apex Classes, Security: allow your profile or permission set.
- [ ] Optional: custom object `Rocket_Action_Log__c` (fields `Idempotency_Key__c` Text(64) unique external id, `Action_Type__c` Text, `Target_Record_Id__c` Text(18), `User__c` Lookup(User)) and platform event `Order_Submitted__e` (field `Order_Id__c` Text(18)). The class works without them.
- [ ] Without the Apex class, order steps answer "The Sales Rocket Apex service is not deployed in this org." and nothing changes.
- [ ] Order steps run on a **pinned** Opportunity (Generate Quote) or Quote (other steps): click it in Related Records first.

### 1.5 Demo pipeline data (optional, you run it)
- [ ] `python -m scripts.seed_pipeline_data --dry-run` shows the plan without connecting.
- [ ] `python -m scripts.seed_pipeline_data` creates about 600 records (100 Accounts, 200 Contacts, 60 Leads, 150 Opportunities across every stage, 100 Tasks) after you type `yes`. It uses your `sf` CLI login, so records are owned by that user: sign in to the app with the same user, or set `PIPELINE_SCOPE=all`.
- [ ] About 1 to 1.5 MB of the 5 MB Developer Edition data storage.
- [ ] `python -m scripts.cleanup_pipeline_data` deletes exactly those records (names starting `SR `, emails at `sr-seed.example.com`) after you type `yes`.
- [ ] `python -m scripts.reset_pipeline_data --dry-run` shows what it would restore, recreate and delete (read-only). Without the flag and after you type `yes` it puts the seeded pipeline back to its starting stages, amounts and dates, keeping Ids, and removes Quotes, Orders and extra records added while testing. Activated Orders must be deactivated first; records without the `SR ` marker are left alone.

---

## 2. Google Gemini (Google AI Studio)

- [ ] Go to aistudio.google.com, sign in, **Get API key → Create API key**.
- [ ] Copy it to `GOOGLE_GENERATIVE_AI_API_KEY` (**Secret**).
- [ ] **Model (optional):** set `GEMINI_MODEL` (Config) to pin a model id. If unset, the app uses the `gemini-flash-latest` alias. If the toast says "Gemini model was not found for this key", set `GEMINI_MODEL` to a model id your key lists in AI Studio.
- [ ] **Default model** is `gemini-3.1-flash-lite` (measured under 1 s). Google retires and gates models per account (for example `gemini-2.5-*` is closed to new users), so confirm with the check below.
- [ ] **Fallback (optional):** `GEMINI_FALLBACK_MODEL` (Config), for example `gemini-3-flash-preview`. If the main model answers 503 (overloaded) or 429 (quota), the app tries this one once.
- [ ] **Timeout (optional):** `LLM_TIMEOUT_MS` (Config), default 20000, allowed 1000 to 55000.
- [ ] **Compare models:** `$env:GEMINI_MODELS="modelA,modelB"; pnpm --dir ui check:gemini` times each model with and without reduced thinking.
- [ ] **Check the key and model:** run `pnpm --dir ui check:gemini`. It lists the models your key can call and times one tiny test call, printing Google's real error (404 model not found, 403 key or project, 429 quota). Set `GEMINI_MODEL` to a model from that list.
- [ ] Free-tier limits apply (requests per minute and per day). A "quota or rate limit" hint means wait or upgrade billing.
- [ ] Review: AI Studio's usage and rate-limit pages show request counts and errors for the key.

---

## 3. Upstash Redis

- [ ] console.upstash.com → **Create Database** (Regional, TLS on, region near your Vercel region).
- [ ] Copy the REST credentials:
  - `UPSTASH_REDIS_REST_URL` (Config)
  - `UPSTASH_REDIS_REST_TOKEN` (**Secret**)
- [ ] Skip for local development: the app falls back to an in-memory store.

---

## 4. Auth.js

- [ ] `AUTH_SECRET` (**Secret**): generate with `openssl rand -base64 32` (at least 16 characters). Use a different value per environment.
- [ ] `AUTH_TRUST_HOST=true` (Config) on Vercel so Auth.js trusts the forwarded host.
- [ ] No extra URL variable is needed when `AUTH_TRUST_HOST=true`; the callback host comes from the request. Make sure every host you use is in the Salesforce callback list (1.2).

---

## 5. Vercel

### 5.1 Project
- [ ] Import the GitHub repo. **Root Directory: `ui`**. Framework: Next.js. Package manager: pnpm (install `pnpm install`, build `pnpm build`).

### 5.2 Environment variables (Production and Preview)

| Variable | Type | Notes |
|---|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | **Config** | `false` turns on live mode. It is baked in at build time, so redeploy after changing it. Vercel rejects it as a Secret because `NEXT_PUBLIC_` values are exposed to the browser. |
| `AUTH_SECRET` | Secret | Section 4 |
| `AUTH_TRUST_HOST` | Config | `true` |
| `AUTH_SALESFORCE_ID` | Secret | Section 1.2 |
| `AUTH_SALESFORCE_SECRET` | Secret | Section 1.2 |
| `AUTH_SALESFORCE_ISSUER` | Config | Section 1.3 |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Secret | Section 2 |
| `GEMINI_MODEL` | Config, optional | Section 2 |
| `UPSTASH_REDIS_REST_URL` | Config | Section 3 |
| `UPSTASH_REDIS_REST_TOKEN` | Secret | Section 3 |

- [ ] Never add a `NEXT_PUBLIC_` prefix to any secret.
- [ ] Do **not** set `LLM_DEBUG` on Vercel (the app ignores it there anyway).
- [ ] **Redeploy** after any change: Deployments → latest → ⋯ → Redeploy, with the build cache off when you changed `NEXT_PUBLIC_DEMO_MODE`.
- [ ] Add the final production host to the Salesforce callback URLs (1.2).

---

## 6. Local development (`ui/.env.local`, never committed)

- [ ] Copy `ui/.env.local.example` to `ui/.env.local` and fill in:
  `AUTH_SECRET`, `AUTH_SALESFORCE_ID`, `AUTH_SALESFORCE_SECRET`, `AUTH_SALESFORCE_ISSUER`, `GOOGLE_GENERATIVE_AI_API_KEY`, and `NEXT_PUBLIC_DEMO_MODE=false`.
- [ ] Optional: `GEMINI_MODEL`, and Upstash values (otherwise in-memory).
- [ ] Optional debugging: `LLM_DEBUG=true` prints the exact Gemini prompt and raw output in the terminal. Local only; ignored in production and on Vercel.
- [ ] Restart `pnpm dev` after every change (`NEXT_PUBLIC_*` values are read at start).
- [ ] The file is gitignored. Check with `git status` that it never shows up.

---

## 7. Python agents (`src/`, UC1 to UC4): separate from the UI

- [ ] Python 3.14 virtual environment, `pip install -r requirements.txt`.
- [ ] Salesforce login through the CLI: `sf org login web --alias dev-org`. No `SF_*` credentials go in `.env`.
- [ ] `.env` holds the Anthropic key. Set `LANGSMITH_TRACING=false` unless you want traces.
- [ ] Read paths use `get_sf_readonly()`; writes only behind an approval node.

---

## 8. GitHub

- [ ] Repo: pingmir/sf-agent-poc. Branch from `main` as `feature/<name>`, never commit to `main`.
- [ ] CI (GitHub Actions) runs pytest on pull requests; Vercel builds a Preview per pull request.
- [ ] Merge with squash and delete the branch, after approval.

---

## 9. Verify end to end

1. [ ] Open the app: no yellow "Demo Mode" banner.
2. [ ] Click a Salesforce link: it signs you in (first time) and opens the Lightning record on your instance.
3. [ ] Plan Your Day shows counts that match Salesforce (not 0 / "Plan not available yet").
4. [ ] Run AI Agent returns a Next Best Step; the terminal shows a `[llm] ok …` line.

## 10. Troubleshooting map

| Symptom | Cause | Fix |
|---|---|---|
| Yellow Demo Mode banner | `NEXT_PUBLIC_DEMO_MODE` not `false` at build time | 5.2, redeploy |
| Vercel "Remove the public prefix…" | `NEXT_PUBLIC_DEMO_MODE` saved as Secret | Re-add as Config |
| `error=redirect_uri_mismatch` | Callback URL not registered | 1.2 |
| "Salesforce rejected … quotes INVALID_TYPE" | Quotes not enabled | 1.1 |
| All counts 0, no error | Records owned by another user | 1.1 ownership |
| "Gemini model was not found for this key" | Model id unavailable to the key | 2 (`GEMINI_MODEL`) |
| "Gemini quota or rate limit reached" | Free-tier limit | Wait or upgrade |
| "The Sales Rocket Apex service is not deployed" | Apex class missing | 1.4 |
| "The model output failed validation" | Old build without the sanitiser | Merge and redeploy |
| Hydration warning in the console | A browser extension edits `<body>` | Harmless; already suppressed |
