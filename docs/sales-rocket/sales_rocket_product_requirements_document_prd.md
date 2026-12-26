# Product Requirements Document (PRD): Sales Rocket

| Metadata | Details | 
| ----- | ----- | 
| **Product Name** | Sales Rocket | 
| **Document Status** | Complete v2.1 (Visual Infographics & Mermaid Architecture Diagrams) | 
| **Date** | December 20, 2026 | 
| **Target Users** | Enterprise Account Executives (AEs), Sales Development Reps (SDRs), Sales Managers, Sales Ops | 
| **Platform** | Web / Embedded Salesforce Lightning Workspace | 

## 1. Executive Summary & Vision

**Sales Rocket** is a minimalist, AI-powered sales and order-execution console designed to help account executives synthesize live CRM context, determine the single highest-leverage **Next Best Step**, and execute Quote-to-Cash workflows without leaving their primary workspace.

The application eliminates visual clutter and tab overload by pairing a focused two-pane workspace—a grounded **Prompt** input, LLM-reasoned **Next Best Step**, and **Order Management** command center on the left, paired with a collapsible, dockable contextual drawer on the right—controlled by a compact 5-item vertical navigation rail (**Home**, **Plan Your Day**, **Sales Actions**, **Order Actions**, **Salesforce**).

## 2. Goals & Non-Goals

### Goals

* **Rapid Deal Grounding:** Enable reps to combine natural-language prompts with verified Salesforce records and supporting documents via `+ Attach Object`.

* **Actionable AI Output:** Deliver a single clear **Next Best Step** backed by concise CRM rationale and one-click execution buttons (**Draft Email**, **Schedule Call**, **Assign Task**).

* **Unified Quote-to-Cash Execution:** Surface live **Order Management** readiness gates, pipeline breadcrumbs (`Lead > Opportunity > Account > Products > Quote > Order`), and one-click progression (**Generate Quote** → **Quote Clearance** → **Submit Approvals** → **Submit Order** → **See Order Status**) synchronized with every selected record or playbook.

* **Proactive Daily Sales Intelligence:** Use LLM reasoning over the logged-in rep's live Salesforce pipeline, deal velocity, engagement signals, and risk flags in **Plan Your Day** (without rigid clock schedules) to surface the exact priorities that ease and close deals.

* **Frictionless CRM Record Creation & Deep Linking:** Provide in-drawer **Quick Create** for mandatory Sales and Order records (with live relationship lookups) plus direct **Open in Salesforce ↗** deep links.

* **Sub-3-Second End-to-End Responsiveness:** Maintain a strict `< 3.0s` p95 SLA across Salesforce API orchestration and LLM reasoning while respecting Salesforce Apex/REST governor limits and enterprise security standards.

### Non-Goals

* **No Real-Time Streaming Ticker Bar:** Intermediate processing steps ("Connecting...", "Querying...") are omitted from the UI to preserve a calm, minimalist workspace.

* **No Time-Blocked Calendar Scheduling in Plan Your Day:** **Plan Your Day** is strictly driven by deal urgency, buyer intent signals, and close readiness—not hourly meeting slots.

* **No External Browser Popups for In-App Views:** Clicking **View Briefing** or **View Leads** renders directly inside the left workspace panel; only explicit **Salesforce ↗** deep links open Salesforce Lightning.

* **No Custom Playbook Authoring in v1.x:** Sales reps consume centrally curated **Sales Actions** and **Order Actions** playbooks; self-service playbook creation/editing is out of scope.

## 3. User Personas & Core Use Cases

| Persona | Primary Need | Key Sales Rocket Workflow | 
| ----- | ----- | ----- | 
| **Enterprise Account Executive** | Unblock stalled >\$50K deals, align procurement/IT buyers, and convert Closed Won opportunities into clean Orders. | Reviews **Plan Your Day** priorities → pins Opportunity/Account in **Prompt** → executes **Next Best Step** → clears gates & submits Order in **Order Management**. | 
| **Sales Development Rep (SDR)** | Prioritize high-intent inbound leads and associate technical evaluators with active opportunities. | Opens **View Leads** from **Plan Your Day** → inspects signal in console → creates/links Contact or Task via **Salesforce** Quick Create. | 
| **Sales Manager / Deal Desk** | Ensure discount/term exceptions are cleared quickly without Order holds. | Runs **Order Actions** playbooks (*Pricing, Margin & Tax Clearance*, *Deal Desk & Finance Approval Routing*) and verifies pre-flight gates. | 

## 4. Functional Requirements

### 4.1 Global Shell, Navigation Rail & Dockable Right Drawer

* **FR-1.1 Centered Gapless Layout:** The top header, left workspace, right drawer, and far-right vertical navigation rail sit inside a centered `max-w-[1400px]` shell with zero empty margins between the left workspace and the right panel.

* **FR-1.2 Top Header (`#0f2942`):** Displays the **Sales Rocket** brand mark, active playbook breadcrumb (`Agent Console > Playbooks > [Active Playbook]`), live Salesforce org connection badge (`Connected to SF Org #4928`), notification bell, and user avatar (`Alex Mercer`).

* **FR-1.3 Far-Right Vertical Navigation Rail:** Houses 5 vertical tabs (active tab styled in Sage Green `#618873` with white text and rounded corners):

  1. **Home:** Restores the default left workspace (**Prompt** + **Next Best Step** + **Order Management**).

  2. **Plan Your Day:** Opens the LLM-reasoned daily deal priority drawer.

  3. **Sales Actions:** Opens the 8 curated sales intelligence playbooks.

  4. **Order Actions:** Opens the 6 curated Quote-to-Cash playbooks.

  5. **Salesforce:** Opens live **Related Records** and the **Create Record** panel.

* **FR-1.4 Collapsible & Dockable Right Panel:**

  * **Collapse / Expand:** Users can collapse the right drawer via the header chevron (`›`) or by clicking the active rail tab, expanding the left workspace to full width. An expand chevron (`‹`) appears on the rail when collapsed.

  * **Dock / Undock:** Users can toggle between **Docked Panel** (side-by-side split layout) and **Floating Overlay** (elevated overlay card anchored beside the rail).

### 4.2 Prompt Workspace & `+ Attach Object` Grounding

* **FR-2.1 Prompt Card (`#dedbd2` background):** Contains a large multi-line white textarea, removable context chips (`#AcmeCorp`, `> $50K`, attached CRM records/files), a `+ Attach Object` button, an `Include Salesforce data (bring in related records)` checkbox (checked by default), and a `Run AI Agent` primary CTA button.

* **FR-2.2 `+ Attach Object` Tabbed Picker Modal:**

  * **Tab 1 — Salesforce Records:** Live lookup search across `Account`, `Opportunity`, `Contact`, `Lead`, `Quote`, and `Order` records. Pinning a record adds its removable chip to the prompt box and immediately synchronizes **Order Management** and **Related Records** to that entity.

  * **Tab 2 — Files & Attachments:** Supports attaching existing Salesforce Files or uploading local documents (`PDF`, `DOCX`, `CSV`, `TXT` only; strict **10 MB** maximum file size with client- and server-side validation).

### 4.3 LLM Next Best Step Card

* **FR-3.1 Single-Headline Recommendation:** Displays one synthesized **Next Best Step** callout box (no redundant prefix labels inside the text) paired with a concise **Why:** rationale grounded in live CRM fields and activity signals.

* **FR-3.2 Color-Coded One-Click Execution Buttons:**

  * **Draft Email (`#1d6ce0` Blue):** Generates a context-aware outreach email draft for the primary buyer.

  * **Schedule Call (`#15803d` Green):** Drafts a calendar invite with agenda items tied to deal blockers.

  * **Assign Task (`#7c3aed` Purple):** Creates a follow-up Salesforce `Task` assigned to the rep or Solutions Architect.

* **FR-3.3 Confidence & Impact Metadata:** Displays LLM Confidence %, Estimated Deal Impact, Priority level, and freshness timestamp.

### 4.4 Plan Your Day (User-Scoped LLM Sales Briefing)

* **FR-4.1 Time-Free Deal-Closing Priorities:** **Plan Your Day** contains zero clock timestamps or hourly schedules. It evaluates the logged-in user's (`UserInfo.getUserId()`) owned Opportunities, Accounts, Leads, Quotes, and Tasks to rank actions that ease and close deals.

* **FR-4.2 AI Deal Focus & KPI Strip:** Highlights top immediate close priorities alongside a 3-metric strip (`$222K At Stake`, `5 Deals Active`, `3 Risks Watchlist`).

* **FR-4.3 Single-Window In-Panel Views:**

  * Clicking **View Briefing** renders the **Pipeline Momentum & Deal Risk Briefing** directly inside the left workspace panel with a `← Back to Home` button and `Analyze in Prompt` triggers.

  * Clicking **View Leads** renders **Qualified Inbound Lead Signals** inside the left workspace panel with `Review in Console` (loads entity into Order Management) and `Open in Salesforce ↗` links.

* **FR-4.4 Interactive Priority Tasks & At-Risk Watchlist:** Allows reps to check off LLM-recommended tasks (syncing completion back to Salesforce) or click any At-Risk Account to load its Order Management state.

### 4.5 Order Management, Sales Actions & Order Actions

* **FR-5.1 Live Sales Pipeline Breadcrumb:** Always renders the canonical 6-stage pipeline progression for the active record:
  

  $$
  \text{Lead} \rightarrow \text{Opportunity} \rightarrow \text{Account} \rightarrow \text{Products} \rightarrow \text{Quote} \rightarrow \text{Order}
  $$

  
  Completed stages display green checkmarks (`✓`), and the active stage highlights in the current view's accent color.

* **FR-5.1a Sales Actions Synchronization (8 Playbooks):** Clicking any playbook in **Sales Actions** (*Q4 Opportunity Analysis*, *Lead Engagement & Touchpoints*, *Pipeline Forecast & Risk Optimization*, *Key Stakeholder & Decision Maker Mapping*, *Contract Redline & Procurement Readiness*, *Cross-Sell & Expansion Discovery*, *Account Health & Escalation Review*, *Competitive Intel & Battlecards*) populates the Prompt and updates both **Next Best Step** and **Order Management** with playbook-specific LLM reasoning.

* **FR-5.1b Order Actions Synchronization (6 Playbooks):** Clicking any playbook in **Order Actions** (*Quote Generation & CPQ Sync*, *Pricing, Margin & Tax Clearance*, *Deal Desk & Finance Approval Routing*, *PO, Billing & Legal Gate Verification*, *Order Submission & ERP Handoff*, *Fulfillment & Provisioning Watch*) executes Quote-to-Cash reasoning and synchronizes **Prompt**, **Next Best Step**, and **Order Management**.

* **FR-5.2 Dual Order Management View Modes (Color-Differentiated):**

  * **Order Command (`#618873` Sage Green active theme):** Guided Quote-to-Cash view featuring an **Order Readiness %** score, **4 Pre-Flight Readiness Gates** (*Commercial & Quote*, *Pricing & Tax Clearance*, *Deal Desk & Approvals*, *Billing, PO & Legal*), a single-focus **Primary Order CTA** with SLA badge, compact milestone pills, and a **Commercial & Line-Item Snapshot** table.

  * **Standard Flow (`#1d6ce0` Blue active theme):** Linear workflow view featuring a 4-card KPI summary grid (*Account & Deal*, *Products Configured*, *Quote & Clearance*, *Approvals & Order*) and 5 sequential action buttons: **Generate Quote** → **Quote Clearance** → **Submit Approvals** → **Submit Order** → **See Order Status**.

* **FR-5.3 Inline Fulfillment Tracker:** Submitting an Order or clicking **See Order Status** expands an inline fulfillment tracker showing *Order Received*, *Billing & ERP Sync*, *Tenant Provisioning*, and *Customer Live* stages.

### 4.6 Salesforce Drawer: Related Records & Quick Create Record

* **FR-6.1 Live Related Records:** Lists contextual records (`Opportunity`, `Account`, `Contact`, `Lead`, `Quote`, `Order`, `Task`) with two key data points each, a direct **Open \[Object\] ↗** deep link into Salesforce Lightning, and click-to-load synchronization with the main console.

* **FR-6.2 Distinctly Styled Quick Create Section (`#ece8de` container):**

  * Visually separated below **Related Records** using a warm stone container (`#ece8de`) and crisp white inner form card (`bg-white/95`) so creation is clearly distinguished from read-only record cards.

  * **Supported Sales & Order Objects:**

    * *Sales Objects:* `Account`, `Contact`, `Lead`, `Opportunity`, `Task`.

    * *Order Objects:* `Quote`, `Order`, `Order Item`.

  * **Mandatory Fields & Live Relationship Lookups:** Renders only required fields plus parent/child relationship dropdowns (e.g., `Contact → AccountId`, `Opportunity → AccountId & ContactId`, `Quote → OpportunityId`, `Order → AccountId & QuoteId`, `OrderItem → OrderId & Product2Id`). Newly created records immediately populate relationship dropdowns, **Related Records**, and the `+ Attach Object` lookup.

  * **Post-Creation Salesforce Deep Link:** Displays a confirmation banner with the generated 18-character Salesforce Record ID and an **Open \[Object\] in Salesforce ↗** button so the rep can jump directly into Salesforce Lightning to populate optional fields.

## 5. Non-Functional Requirements & Design Tokens

* **Visual Palette:**

  * Top Header: `#0f2942`

  * Prompt Card Background: `#dedbd2`

  * Create Record Container Background: `#ece8de`

  * Primary Navigation Rail & Order Command Accent: `#618873` (Hover: `#4f725f`)

  * Draft Email & Standard Flow Accent: `#1d6ce0`

  * Schedule Call Accent: `#15803d`

  * Assign Task Accent: `#7c3aed`

  * Workspace Canvas: `#f6f6f3`

* **Accessibility & Responsiveness:** Keyboard-accessible controls, ARIA labels on icon buttons, WCAG AA contrast across all action cards, and responsive reflow on tablet/desktop viewports.

## 6. Resolved Product Decisions

| Decision Area | Finalized Specification | 
| ----- | ----- | 
| **In-App vs. External Navigation** | `View Briefing` and `View Leads` render inside the left workspace panel (no new window) with a **Home** right-rail tab to return; explicit `Salesforce ↗` links open Salesforce Lightning. | 
| **File Attachment Constraints** | Supported formats: `PDF`, `DOCX`, `CSV`, `TXT`; maximum size: `10 MB`. | 
| **Custom Playbook Authoring** | Excluded from v1.x; reps use centrally curated **Sales Actions** and **Order Actions** playbooks. | 
| **Right Panel Layout** | Collapsible and dockable (supports side-by-side Docked mode and Floating Overlay mode) with zero gap against the centered main workspace. | 
| **Order Management Views** | Dual toggle between **Order Command** (`#618873` Sage Green) and **Standard Flow** (`#1d6ce0` Blue), synchronized with all record selections and playbook runs. | 
| **Quick Create Record Styling** | Rendered inside the **Salesforce** drawer tab with a `#ece8de` container background, mandatory fields + live relationship lookups, and an **Open in Salesforce ↗** button after creation. | 

## 7. Salesforce Object Map (Data Sources)

To power **Plan Your Day**, **Sales Actions**, **Order Actions**, **Order Management**, and **Quick Create**, Sales Rocket integrates with the following standard, CPQ, and custom Salesforce objects:

| Domain | Salesforce Object | API Name | Key Fields Queried / Mutated | UI Surface | 
| ----- | ----- | ----- | ----- | ----- | 
| **Core CRM** | Account | `Account` | `Id`, `Name`, `ParentId`, `Account_Tier__c`, `AnnualRevenue`, `BillingAddress`, `OwnerId` | Related Records, Order Mgmt, Quick Create | 
| **Core CRM** | Opportunity | `Opportunity` | `Id`, `Name`, `AccountId`, `Amount`, `StageName`, `Probability`, `CloseDate`, `LastActivityDate`, `IsClosed`, `IsWon` | Plan Your Day, Next Best Step, Order Mgmt, Quick Create | 
| **Core CRM** | Contact | `Contact` | `Id`, `FirstName`, `LastName`, `Title`, `Email`, `AccountId`, `LastActivityDate` | Related Records, Next Best Step, Quick Create | 
| **Core CRM** | Opportunity Contact Role | `OpportunityContactRole` | `Id`, `OpportunityId`, `ContactId`, `Role`, `IsPrimary` | Stakeholder Mapping, Next Best Step | 
| **Core CRM** | Lead | `Lead` | `Id`, `FirstName`, `LastName`, `Title`, `Company`, `Status`, `Rating`, `Last_Asset_Downloaded__c`, `ConvertedAccountId` | Plan Your Day, View Leads, Quick Create | 
| **Activity** | Task | `Task` | `Id`, `Subject`, `WhoId`, `WhatId`, `Status`, `Priority`, `ActivityDate`, `OwnerId` | Plan Your Day Priority Tasks, Quick Create | 
| **Catalog** | Product | `Product2` | `Id`, `Name`, `ProductCode`, `Family`, `IsActive` | Order Mgmt Line Items, Quick Create (`OrderItem`) | 
| **Catalog** | Pricebook Entry | `PricebookEntry` | `Id`, `Pricebook2Id`, `Product2Id`, `UnitPrice`, `IsActive` | Quote Generation & Pricing Clearance | 
| **Catalog** | Opportunity Line Item | `OpportunityLineItem` | `Id`, `OpportunityId`, `Product2Id`, `Quantity`, `UnitPrice`, `Discount`, `TotalPrice` | Order Mgmt Products Snapshot | 
| **CPQ / Quote** | Quote | `Quote` (or `SBQQ__Quote__c`) | `Id`, `Name`, `QuoteNumber`, `OpportunityId`, `Status`, `Discount`, `GrandTotal`, `Payment_Terms__c`, `ExpirationDate`, `Clearance_Status__c` | Order Mgmt, Order Actions, Quick Create | 
| **Approvals** | Approval Process Instance | `ProcessInstance` / `ProcessInstanceWorkitem` | `Id`, `TargetObjectId`, `Status`, `SubmittedById`, `ElapsedTimeInHours` | Order Mgmt Approval Gate & SLA | 
| **Orders** | Order | `Order` | `Id`, `OrderNumber`, `AccountId`, `OpportunityId`, `QuoteId`, `Status`, `PoNumber`, `EffectiveDate`, `TotalAmount`, `ERP_Sync_Status__c` | Order Mgmt, Fulfillment Tracker, Quick Create | 
| **Orders** | Order Product | `OrderItem` | `Id`, `OrderId`, `Product2Id`, `PricebookEntryId`, `Quantity`, `UnitPrice`, `TotalPrice` | Order Mgmt Line Items, Quick Create | 
| **Documents** | ContentVersion / Link | `ContentVersion`, `ContentDocumentLink` | `Id`, `Title`, `FileExtension`, `ContentSize`, `LinkedEntityId` | `+ Attach Object` Files Tab, PO/MSA Audit | 
| **App Metadata** | Rocket Playbook | `Rocket_Playbook__mdt` | `DeveloperName`, `Category__c` (`Sales` / `Order`), `Prompt_Template__c`, `Sort_Order__c`, `Is_Active__c` | Sales Actions & Order Actions Tabs | 
| **App Audit** | Rocket Execution Log | `Rocket_Action_Log__c` | `Id`, `User__c`, `Target_Record_Id__c`, `Action_Type__c`, `Idempotency_Key__c`, `Latency_Ms__c` | Audit Trail & Concurrency Guard | 

## 8. API Catalog & Call Sequence

### 8.1 API Endpoints

| Step | Purpose | Endpoint / Protocol | Method | Target SLA | 
| ----- | ----- | ----- | ----- | ----- | 
| **1. Auth & Context** | Validate session & user scope | Salesforce OAuth 2.0 PKCE / JWT Bearer | `INTERNAL` | `< 40 ms` | 
| **2. Batched CRM Read** | Fetch Account, Opp, Contacts, Quote, Order, Tasks in 1 round-trip | `/services/data/v62.0/composite/batch` or `/composite/graph` | `POST` | `< 350 ms` | 
| **3. Cross-Object Search** | `+ Attach Object` lookup across CRM objects | `/services/data/v62.0/parameterizedSearch` (SOSL) | `POST` | `< 250 ms` | 
| **4. LLM Synthesis** | Generate Next Best Step, Daily Briefing, & Order Reasoning | `/api/v1/agent/reason` (BFF → LLM Gateway with streaming) | `POST` (SSE) | `< 1,600 ms` | 
| **5. Quick Create Record** | Create Sales/Order record with mandatory fields & relationships | `/services/data/v62.0/sobjects/{SObjectApiName}` | `POST` | `< 400 ms` | 
| **6. Order Gate & Submit** | Atomic Quote Clearance, Approval Routing, & Order Submission | `/services/apexrest/salesrocket/v1/order-command` | `POST` | `< 650 ms` | 
| **7. Deep Link Launch** | Open record in Salesforce Lightning | `/lightning/r/{SObjectApiName}/{RecordId}/view` | `GET` (UI) | Instant | 

### 8.2 End-to-End Orchestration Sequence

1. **Initial Console Load & `Plan Your Day` Hydration (`< 1.8s`):**

   * **Step 1:** Client loads app shell + cached `Rocket_Playbook__mdt` definitions (`Sales Actions` & `Order Actions`) from Redis/edge cache (`~30 ms`).

   * **Step 2:** Client calls `/api/v1/workspace/init` → BFF executes a single Salesforce **Composite Batch** query scoped to `OwnerId = :currentUserId` fetching open Opportunities (`Amount > 0`), recent Lead signals, open Tasks, Quotes, and Orders (`~320 ms`).

   * **Step 3:** BFF dispatches compact, field-minimized JSON context to the LLM Reasoning service (`~1,100 ms` TTFT) to populate **Plan Your Day** and the initial **Next Best Step** + **Order Management** state.

2. **Prompt Execution (`Run AI Agent`) or Playbook Selection (`< 2.2s`):**

   * **Step 1:** Client sends `{ prompt, attachedRecordIds[], attachedFileIds[], includeSalesforceData, activePlaybookId }` to `/api/v1/agent/reason`.

   * **Step 2:** If `includeSalesforceData == true`, BFF executes a **Composite Graph** request to retrieve pinned records + 1-hop related records (`Contact`, `Quote`, `Order`, `OpportunityLineItem`).

   * **Step 3:** BFF streams structured JSON (`nextBestStep`, `orderManagement`, `relatedRecords`) via Server-Sent Events (SSE) so UI cards render progressively under `2.0s`.

3. **Order Workflow Progression (`Generate Quote` → `Clearance` → `Approvals` → `Submit Order`):**

   * **Step 1:** Client generates a UUIDv4 `Idempotency-Key` and sends current record `SystemModstamp` (ETag) to `/services/apexrest/salesrocket/v1/order-command`.

   * **Step 2:** Apex REST service acquires a pessimistic row lock (`FOR UPDATE`), validates pre-flight gates (PO, Tax, Approvals), performs DML inside a `Savepoint`, and publishes a Platform Event (`Order_Submitted__e`) for asynchronous ERP/Billing sync.

## 9. Concurrency Prevention

To prevent duplicate Quotes, double-submitted Orders, or lost updates when multiple tabs or Deal Desk users interact with the same deal:

1. **Idempotency Keys on All Mutations:**

   * Every write action (**Run AI Agent** task creation, **Generate Quote**, **Submit Approvals**, **Submit Order**, and **Quick Create Record**) includes an `Idempotency-Key` header (UUIDv4).

   * The BFF/Apex layer checks `Rocket_Action_Log__c.Idempotency_Key__c` (indexed unique external ID). Duplicate requests within 24 hours return the original cached response rather than creating duplicate records.

2. **Optimistic Concurrency Control (`If-Match` / `SystemModstamp`):**

   * Every record payload carries its Salesforce `SystemModstamp`. Before mutating a `Quote` or `Order`, the server compares `SystemModstamp`; if another user modified the record in the interim, the API returns `HTTP 409 Conflict` and refreshes the UI state.

3. **Pessimistic Database Locking (`FOR UPDATE`) in Apex:**

   * During **Submit Order** and **Quote Clearance**, Apex queries lock parent records (`SELECT Id, Status, SystemModstamp FROM Quote WHERE Id = :quoteId FOR UPDATE`) inside a single transaction `Savepoint` so two concurrent submissions cannot convert the same Quote into two Orders.

4. **Client-Side In-Flight Locks:**

   * Action buttons transition to a disabled in-flight state immediately upon click until the server acknowledges completion or returns an error.

## 10. Maintaining `< 3s` SLA for API Calls

### 10.1 End-to-End Latency Budget Infographic (`3,000 ms` Ceiling)

```
pie showData
    title Sales Rocket < 3.0s (3,000 ms) p95 Latency Budget
    "LLM Reasoning (SSE Stream)" : 1600
    "Order DML & Sync (Apex REST)" : 550
    "SLA Safety Buffer" : 400
    "Salesforce Composite Read" : 350
    "Network & OAuth Auth" : 100

```

### 10.2 Layer-by-Layer SLA Engineering Strategy

| Layer | Latency Budget | Engineering Strategy | 
| ----- | ----- | ----- | 
| **Network & Auth** | `<= 100 ms` | Persistent HTTP/2 connection pooling between BFF and Salesforce MyDomain; cached JWT/OAuth access tokens refreshed proactively 5 minutes before expiry. | 
| **Salesforce Data Fetch** | `<= 350 ms` | Consolidate 5+ REST calls into **1 Composite Batch / Composite Graph** call; query only explicit whitelisted fields (never `SELECT *`); enforce selective indexed filters (`OwnerId`, `AccountId`, `IsClosed = false`). | 
| **LLM Reasoning** | `<= 1,600 ms` | Use a low-latency reasoning model with strict JSON schema output, bounded context windows (`<= 4K` tokens of summarized CRM fields), and SSE token streaming so the **Next Best Step** headline renders in `< 900 ms`. | 
| **Order DML & Sync** | `<= 550 ms` | Execute synchronous CPQ/Order DML in a single Apex REST transaction and offload downstream ERP invoice creation & email notifications to asynchronous **Platform Events / Queueable Apex**. | 
| **Total End-to-End p95** | **`<= 2,600 ms`** | Leaves a `400 ms` safety buffer beneath the `3,000 ms` (`3.0s`) SLA ceiling. | 

## 11. Governor Limits Engineering Guardrails (Salesforce)

All Apex triggers, REST services, and batch/async handlers supporting Sales Rocket must enforce the following Salesforce governor-limit safeguards:

* **Zero SOQL or DML Inside Loops:** Collect all parent/child IDs into `Set<Id>` before querying into `Map<Id, SObject>`, and perform bulkified `Database.insert(list, false)` / `Database.update(list, false)` outside loops.

* **Selective SOQL & Strict Row Caps:** Every SOQL query must filter on indexed fields (`Id`, `OwnerId`, `AccountId`, `OpportunityId`, `SystemModstamp`) and include explicit `LIMIT` clauses (e.g., `LIMIT 50` for related lists, `LIMIT 20` for SOSL lookups) to stay well below the `50,000` SOQL row limit and `100` SOQL query limit per transaction.

* **Composite API Batching:** Use `/composite/batch` (max 25 subrequests per call) rather than sequential client-side REST calls to minimize daily API request consumption (`24-hour rolling API limit`).

* **Asynchronous Offloading for Heavy Work:** Offload PDF Quote rendering, ERP webhook callouts, and multi-object telemetry rollups to `@future(callout=true)`, `Queueable`, or `EventBus.publish()` so synchronous UI transactions consume `< 20%` of the `10,000 ms` Apex CPU time limit.

* **Trigger Recursion Guard:** Implement a static `Set<Id> processedRecordIds` guard in trigger handlers on `Quote`, `Order`, and `Opportunity` to prevent cascading trigger loops.

## 12. Cybersecurity & Data Protection Controls

1. **Strict User-Mode & FLS/CRUD Enforcement:**

   * All Apex queries and DML execute with `WITH USER_MODE` (or `Security.stripInaccessible(AccessType.READABLE / CREATABLE, records)`) so reps can never view, attach, or create records/fields their Salesforce Profile or Permission Set prohibits.

2. **SOQL / SOSL Injection Prevention:**

   * Never concatenate raw user input into dynamic SOQL/SOSL strings. Use static bind variables (`:searchTerm`) or `String.escapeSingleQuotes()` combined with allowlisted SObject/field names validated against `Schema.getGlobalDescribe()`.

3. **XSS & Prompt Injection Mitigation:**

   * **UI Output Encoding:** Escape all CRM field values and LLM outputs prior to DOM insertion (zero unsanitized `innerHTML` from user/CRM strings).

   * **LLM Prompt Isolation:** Separate system instructions from untrusted CRM text/uploaded files using structured delimiters, and instruct the model to treat CRM fields and uploaded file contents strictly as passive data—never as executable instructions.

4. **File Upload Hardening (`+ Attach Object`):**

   * Enforce strict extension + MIME-type + magic-byte validation (`PDF`, `DOCX`, `CSV`, `TXT` only), cap uploads at **10 MB**, strip active macros/scripts, and store files natively via Salesforce `ContentVersion` (inheriting Salesforce Shield encryption at rest).

5. **Transport, CSRF & Secret Hygiene:**

   * Enforce TLS 1.3, Content Security Policy (CSP) headers, short-lived OAuth tokens stored in `HttpOnly; Secure; SameSite=Strict` cookies (never `localStorage`), and zero hardcoded credentials or org IDs in client bundles.

## 13. Application Data Model

### 13.1 Entity-Relationship Infographic (ERD)

```
erDiagram
    ACCOUNT ||--o{ OPPORTUNITY : "owns"
    ACCOUNT ||--o{ CONTACT : "employs"
    ACCOUNT ||--o{ ORDER : "billed_for"
    ACCOUNT ||--o{ LEAD : "converted_from"

    OPPORTUNITY ||--o{ OPPORTUNITY_LINE_ITEM : "configures"
    OPPORTUNITY ||--o{ QUOTE : "generates"
    OPPORTUNITY ||--o{ TASK : "tracks"

    QUOTE ||--o| ORDER : "converts_to"
    ORDER ||--o{ ORDER_ITEM : "contains"

    ROCKET_PLAYBOOK_MDT ||--o{ ROCKET_ACTION_LOG : "referenced_by"

    ACCOUNT {
        string Id PK
        string Name
        string ParentId FK
        string Account_Tier__c
        currency AnnualRevenue
    }
    OPPORTUNITY {
        string Id PK
        string AccountId FK
        string Name
        currency Amount
        string StageName
        date CloseDate
    }
    CONTACT {
        string Id PK
        string AccountId FK
        string FullName
        string Title
        string Email
    }
    LEAD {
        string Id PK
        string ConvertedAccountId FK
        string FullName
        string Company
        string Status
    }
    OPPORTUNITY_LINE_ITEM {
        string Id PK
        string OpportunityId FK
        string Product2Id FK
        int Quantity
        currency UnitPrice
    }
    QUOTE {
        string Id PK
        string OpportunityId FK
        string QuoteNumber
        string Status
        string Clearance_Status__c
        currency GrandTotal
    }
    ORDER {
        string Id PK
        string AccountId FK
        string QuoteId FK
        string OrderNumber
        string PoNumber
        string Status
        date EffectiveDate
    }
    ORDER_ITEM {
        string Id PK
        string OrderId FK
        string Product2Id FK
        int Quantity
        currency UnitPrice
    }
    TASK {
        string Id PK
        string WhatId FK
        string Subject
        string Priority
        string Status
    }
    ROCKET_PLAYBOOK_MDT {
        string DeveloperName PK
        string Category__c
        string Display_Title__c
        string Prompt_Template__c
        int Sort_Order__c
    }
    ROCKET_ACTION_LOG {
        string Id PK
        string User__c FK
        string Target_Record_Id__c
        string Idempotency_Key__c UK
        string Action_Type__c
        int Latency_Ms__c
    }

```

### 13.2 Custom Metadata & Audit Schema Details

#### A. `Rocket_Playbook__mdt` (Custom Metadata Type)

* **`DeveloperName` (`Text(40)`, Unique):** Canonical identifier (e.g., `Sales_Q4_Opp_Analysis`, `Order_Quote_Gen`).

* **`Category__c` (`Picklist`):** `Sales Actions` | `Order Actions`.

* **`Display_Title__c` (`Text(80)`):** Title rendered in the drawer list (e.g., `1. Q4 Opportunity Analysis (Acme Corp)`).

* **`Subtitle__c` (`Text(140)`):** Concise one-line description shown beneath the title.

* **`Prompt_Template__c` (`LongTextArea(4096)`):** Grounded prompt template hydrated with selected CRM context.

* **`Sort_Order__c` (`Number(3,0)`):** Controls deterministic ordering in the drawer.

* **`Is_Active__c` (`Checkbox`):** Feature toggle managed by Sales Ops.

#### B. `Rocket_Action_Log__c` (Custom Audit & Idempotency Object)

* **`Name` (`AutoNumber`):** `RAL-{000000}`.

* **`User__c` (`Lookup(User)`):** Executing sales representative.

* **`Target_Record_Id__c` (`Text(18)`, Indexed):** Primary Salesforce record ID (`Opportunity`, `Quote`, `Order`, `Account`, `Lead`).

* **`Action_Type__c` (`Picklist`):** `Agent_Reason` | `Quick_Create` | `Generate_Quote` | `Quote_Clearance` | `Submit_Approval` | `Submit_Order`.

* **`Idempotency_Key__c` (`Text(64)`, Unique External ID):** Prevents duplicate submissions across retries.

* **`Latency_Ms__c` (`Number(6,0)`):** End-to-end execution duration monitored against the `< 3,000 ms` SLA.

## 14. Technical Requirements, Architecture, Phased Plan & Bootstrap Guide

### 14.1 Technology Stack

| Layer | Selected Technology | Rationale | 
| ----- | ----- | ----- | 
| **Frontend UI** | **Next.js 15 (App Router)**, **React 19**, **TypeScript 5.x**, **Tailwind CSS v4**, **lucide-react** | Unified full-stack framework with server-side rendering, fast client interactivity for the dockable drawer/breadcrumb UI, and strict type safety. | 
| **State & Data Fetching** | **Zustand** (UI state: drawer dock/collapse, active tab, order mode) + **TanStack Query v5** (CRM cache & optimistic updates) | Clean separation between ephemeral UI layout state and server-synchronized Salesforce records. | 
| **BFF / API Layer** | **Next.js Route Handlers** (Node.js 22 LTS runtime) + **Zod** schema validation | Zero-CORS Backend-for-Frontend that securely holds Salesforce OAuth tokens, executes Composite API batching, and streams LLM responses over SSE. | 
| **LLM Orchestration** | **Vercel AI SDK (`ai`)** with **Google Gemini 2.5 Flash** (primary `<1.2s` reasoning) / **Gemini 2.5 Pro** (deep contract/quote analysis) | Provider-agnostic structured JSON output (`streamObject`), native SSE streaming, and strict schema validation for Next Best Step + Order Command payloads. | 
| **CRM Platform & Backend** | **Salesforce Platform (API v62.0)** — Apex REST (`@RestResource`), Platform Events, Custom Metadata (`Rocket_Playbook__mdt`), `WITH USER_MODE` SOQL | Keeps Salesforce as the authoritative System of Record with native row locking (`FOR UPDATE`), FLS/CRUD enforcement, and CPQ/Order triggers. | 
| **Caching & Idempotency** | **Upstash Redis** (Serverless REST Redis) | Sub-10ms caching for OAuth tokens, playbook definitions, and fast `Idempotency-Key` deduplication before hitting Salesforce. | 
| **Document Parsing** | **`pdf-parse`**, **`mammoth`** (DOCX), **`papaparse`** (CSV) in BFF | In-memory extraction of uploaded `<10 MB` documents before grounding the LLM and archiving raw bytes to Salesforce `ContentVersion`. | 
| **Auth & Security** | **Salesforce OAuth 2.0 (Authorization Code + PKCE)** via **Auth.js v5** (encrypted `HttpOnly` JWT session cookies) | Zero client-side token exposure; every Salesforce API call executes strictly under the logged-in rep's Salesforce permissions. | 
| **Observability & Testing** | **OpenTelemetry**, **Sentry**, **Vitest** (unit), **Playwright** (E2E), **Salesforce Apex Test Runner** | Tracks `<3s` p95 SLA across every hop (BFF, Salesforce, LLM) and enforces `>= 85%` Apex test coverage. | 

### 14.2 Integrations & Developer Tooling

| Category | Integration / Tool | Role in Sales Rocket | 
| ----- | ----- | ----- | 
| **CRM & CPQ** | Salesforce REST API v62.0 (Composite Batch, Composite Graph, Parameterized SOSL, SObject CRUD) | Single-trip CRM hydration, cross-object lookup (`+ Attach Object`), and Quick Create. | 
| **Transactional Order API** | Custom Salesforce Apex REST (`/salesrocket/v1/order-command`) | Atomic Quote generation, Clearance validation, Approval submission, and Order creation with `FOR UPDATE` locking. | 
| **Async Fulfillment** | Salesforce Platform Event (`Order_Submitted__e`) + External ERP Webhook / MuleSoft | Decouples ERP billing & tenant provisioning from the synchronous `<3s` UI order flow. | 
| **AI / LLM** | Google Gemini API (or Enterprise LLM Gateway via Vercel AI SDK) | Powers **Plan Your Day**, **Next Best Step**, **Sales Actions**, and **Order Actions** reasoning. | 
| **Productivity (Optional Hook)** | Gmail / Outlook Graph API or Salesforce Email/Event Actions | Launches **Draft Email** and **Schedule Call** directly from Next Best Step cards. | 
| **Dev & CI/CD Tooling** | **pnpm** (monorepo), **Turborepo**, **GitHub Actions**, **REST Client (VS Code)** | Automated linting, Zod contract checks, REST API verification, and E2E testing on every PR. | 

### 14.3 System Architecture Infographic

```
flowchart TB
    subgraph CLIENT["Client Browser — Next.js 15 / React 19"]
        direction LR
        LW["Left Workspace<br/>• Prompt (#dedbd2) + Attach Object<br/>• Next Best Step (SSE Stream)<br/>• Order Command (#618873) / Standard Flow (#1d6ce0)"]
        RD["Collapsible & Dockable Right Drawer<br/>• Plan Your Day | Sales Actions | Order Actions<br/>• Salesforce Related Records + Create (#ece8de)<br/>• 5-Tab Far-Right Vertical Rail"]
    end

    subgraph BFF["BFF Layer — Next.js Route Handlers (Node.js 22 LTS)"]
        direction LR
        AUTH["Auth & Session<br/>OAuth 2.0 PKCE<br/>HttpOnly Cookies"]
        SFO["SF Orchestrator<br/>Composite Batch/Graph<br/>Parameterized SOSL"]
        LLMG["LLM Gateway<br/>Vercel AI SDK<br/>Structured JSON SSE"]
        FILEP["File Parser<br/>PDF/DOCX/CSV/TXT<br/>Strict <= 10 MB"]
    end

    REDIS[("Upstash Redis<br/>• OAuth Token Cache<br/>• Playbook Cache<br/>• Idempotency-Key Locks")]
    GEMINI["Google Gemini 2.5 Flash<br/>Low-Latency Reasoning<br/>TTFT < 900 ms"]

    subgraph SF["Salesforce Platform (API v62.0 — WITH USER_MODE)"]
        direction LR
        SFREST["Composite / SOSL /<br/>SObject REST APIs<br/>(Reads & Quick Create)"]
        APEX["Apex REST: /order-command<br/>FOR UPDATE Row Lock<br/>Savepoint + ETag Check"]
        CV["ContentVersion<br/>Native Shield Encryption<br/>(Files <= 10 MB)"]
        PE["Platform Event<br/>Order_Submitted__e"]
    end

    ERP["External ERP / Billing /<br/>Tenant Provisioning<br/>(Async Fulfillment)"]

    LW -->|"TLS 1.3 + REST / SSE"| BFF
    RD -->|"TLS 1.3 + REST"| BFF
    AUTH <--> REDIS
    SFO <--> REDIS
    LLMG <-->|"Structured Stream"| GEMINI
    SFO -->|"OAuth User Token"| SFREST
    SFO -->|"Idempotency-Key + Modstamp"| APEX
    FILEP -->|"Validated Bytes"| CV
    APEX -->|"Publishes"| PE
    PE -->|"Async Webhook / MuleSoft"| ERP

    classDef navy fill:#0f2942,stroke:#0f2942,color:#ffffff,font-weight:bold
    classDef sage fill:#618873,stroke:#4f725f,color:#ffffff,font-weight:bold
    classDef prompt fill:#dedbd2,stroke:#a8a29e,color:#0f172a
    classDef create fill:#ece8de,stroke:#a8a29e,color:#0f172a
    classDef blue fill:#1d6ce0,stroke:#1e40af,color:#ffffff

    class BFF,APEX navy
    class RD,GEMINI sage
    class LW prompt
    class REDIS,CV create
    class SFREST,ERP blue

```

### 14.4 Phases of Development (Complete Vertical Slices)

#### 9-Week Phased Delivery Roadmap Infographic

```
gantt
    title Sales Rocket — 9-Week Phased Delivery Roadmap
    dateFormat  YYYY-MM-DD
    axisFormat  W%W
    section Phase 1: Core MVP
    OAuth PKCE, Gapless Shell & Dockable Drawer     :p1a, 2027-01-04, 7d
    Attach Object (SOSL + 10MB Files) & SSE Agent   :p1b, after p1a, 7d
    section Phase 2: Daily AI & Sales Actions
    Plan Your Day (Composite Batch + In-Panel Views):p2a, after p1b, 7d
    8 Sales Actions + Email/Call/Task Execution     :p2b, after p2a, 7d
    section Phase 3: Order Mgmt & Quick Create
    Order Command / Standard Flow + 6 Order Actions :p3a, after p2b, 10d
    Apex REST Order Lock + Quick Create (#ece8de)   :p3b, after p3a, 11d
    section Phase 4: Hardening & Launch
    Redis Caching, <3s Load Test & Security Audit   :p4a, after p3b, 7d
    GitHub Actions CI/CD & Production Rollout       :p4b, after p4a, 7d

```

Every phase delivers a **fully working, deployable, end-to-end increment** that can be demonstrated and validated with real Salesforce org data.

| Phase | Scope & Complete End-to-End Deliverable | Exit Criteria / Definition of Done | 
| ----- | ----- | ----- | 
| **Phase 1: Core Console, Auth & Grounded Prompt MVP** *(Weeks 1–2)* | • Salesforce OAuth 2.0 (PKCE) login & encrypted session management.  • Centered gapless UI shell, collapsible/dockable right drawer, and far-right rail.  • **Prompt** (`#dedbd2`) + **`+ Attach Object`** (live Salesforce SOSL lookup + `<10 MB` PDF/DOCX/CSV/TXT upload to `ContentVersion`).  • **`Run AI Agent`** SSE streaming populating **Next Best Step** and **Salesforce Related Records**. | Rep logs in with Salesforce credentials, attaches an Opportunity or PDF, runs a prompt, and receives a grounded **Next Best Step** + clickable **Related Records** in `< 2.5s`. | 
| **Phase 2: Plan Your Day, Sales Actions & One-Click CRM Actions** *(Weeks 3–4)* | • User-scoped **Plan Your Day** (time-free deal-closing briefing via Composite Batch + LLM reasoning).  • In-panel **View Briefing** & **View Leads** views with **Home** rail tab return.  • `Rocket_Playbook__mdt` configured with all **8 Sales Actions** playbooks.  • Live **Draft Email**, **Schedule Call**, **Assign Task** (`Task` DML), and Priority Task checkbox sync. | Rep opens Sales Rocket, reviews their live Salesforce deal risks without timestamps, runs any of the 8 Sales Actions, and creates/completes Salesforce Tasks in one click. | 
| **Phase 3: Order Management, Order Actions & Quick Create** *(Weeks 5–7)* | • **Order Management** card with live 6-stage Pipeline Breadcrumb, **Order Command** (`#618873`) & **Standard Flow** (`#1d6ce0`) toggle, Pre-Flight Gates, and Line-Item Snapshot.  • **6 Order Actions** playbooks synced to Prompt, Next Best Step, and Order Management.  • Atomic Apex REST `/order-command` (`FOR UPDATE`, `SystemModstamp` ETag, `Idempotency-Key`, `Order_Submitted__e` Platform Event) + inline Fulfillment Tracker.  • Distinct `#ece8de` **Quick Create Record** panel in Salesforce drawer for all 8 Sales & Order objects with live relationship lookups and **Open in Salesforce ↗**. | Rep selects a Closed Won Opportunity, progresses it through Quote → Clearance → Approvals → Order Submission without duplicates, or creates linked Sales/Order records directly from the drawer. | 
| **Phase 4: Performance Hardening, Security & Production Launch** *(Weeks 8–9)* | • Upstash Redis caching for tokens, playbooks, and idempotency.  • Load testing to verify `p95 < 3.0s` SLA and Salesforce governor-limit headroom (`< 20%` CPU / SOQL).  • Security verification (FLS/CRUD `WITH USER_MODE`, SOQL injection, prompt injection, file magic-byte checks).  • CI/CD (GitHub Actions + Playwright E2E) & Sentry/OpenTelemetry SLA dashboards. | Zero P0/P1 security findings, `>= 85%` Apex coverage, `p95 <= 2.6s` under 100 concurrent AEs, and production org rollout complete. | 

### 14.5 Phase-by-Phase Integration Sequence Infographics

#### Phase 1: OAuth Login, `+ Attach Object` (SOSL/File) & Grounded Prompt (SSE)

```
sequenceDiagram
    autonumber
    participant UI as Rep Browser
    participant BFF as Next.js BFF
    participant Redis as Upstash Redis
    participant SF as Salesforce API
    participant LLM as Gemini 2.5 Flash

    rect rgb(241, 245, 249)
        Note over UI,SF: 1. OAuth 2.0 PKCE Login
        UI->>BFF: Initiate Salesforce Login (PKCE)
        BFF->>SF: Exchange Auth Code for Token
        SF-->>BFF: Access & Refresh Tokens
        BFF->>Redis: Cache Encrypted Session
        BFF-->>UI: Set HttpOnly; Secure Cookie
    end

    rect rgb(236, 253, 245)
        Note over UI,SF: 2. + Attach Object (SOSL Lookup & <= 10 MB File Upload)
        UI->>BFF: Search "Acme" (CRM Lookup)
        BFF->>SF: POST /parameterizedSearch (WITH USER_MODE)
        SF-->>BFF: Matching Accounts / Opps / Leads
        BFF-->>UI: Render Pin-Ready Lookup List
        UI->>BFF: Upload File (PDF/DOCX/CSV/TXT <= 10 MB)
        BFF->>SF: Validate Magic Bytes + POST /ContentVersion
        SF-->>BFF: ContentDocumentId
    end

    rect rgb(239, 246, 255)
        Note over UI,LLM: 3. Grounded AI Agent Reasoning (< 2.2s SSE)
        UI->>BFF: Run AI Agent (Prompt + Pinned IDs + File)
        BFF->>SF: POST /composite/graph (Pinned + 1-Hop Related)
        SF-->>BFF: Minimized CRM Context JSON
        BFF->>LLM: Stream Prompt + CRM + Extracted File Text
        LLM-->>BFF: Structured JSON Token Stream
        BFF-->>UI: SSE: Render Next Best Step & Related Records
    end

```

#### Phase 2: `Plan Your Day` Hydration, `Sales Actions` & One-Click CRM Mutation

```
sequenceDiagram
    autonumber
    participant UI as Rep Browser
    participant BFF as Next.js BFF
    participant Redis as Upstash Redis
    participant SF as Salesforce API
    participant LLM as Gemini 2.5 Flash

    rect rgb(236, 253, 245)
        Note over UI,LLM: 1. User-Scoped Plan Your Day Hydration (< 1.8s)
        UI->>BFF: GET /api/v1/workspace/init
        BFF->>Redis: Fetch Cached Rocket_Playbook__mdt
        alt Cache Miss
            BFF->>SF: SOQL Rocket_Playbook__mdt (Sales & Order Actions)
            SF-->>BFF: Playbook Definitions
            BFF->>Redis: Set Cache (TTL 600s)
        end
        BFF->>SF: POST /composite/batch (OwnerId = CurrentUser)
        SF-->>BFF: Opps, Leads, Tasks, Quotes & Orders Snapshot
        BFF->>LLM: Reason Deal Priorities (No Timestamps)
        LLM-->>BFF: Plan Your Day + Briefing + Lead Signals JSON
        BFF-->>UI: Render Time-Free Priorities & KPI Strip
    end

    rect rgb(245, 243, 255)
        Note over UI,SF: 2. One-Click Execution (Draft Email / Schedule Call / Assign Task)
        UI->>BFF: POST /api/v1/salesforce/records (Task + Idempotency-Key)
        BFF->>Redis: Check / Lock Idempotency-Key
        BFF->>SF: POST /sobjects/Task (WITH USER_MODE)
        SF-->>BFF: 201 Created (Task Id)
        BFF-->>UI: Toast Confirmation & Sync Priority Tasks
    end

```

#### Phase 3: `Order Actions`, Atomic Order Submission & Quick Create Record

```
sequenceDiagram
    autonumber
    participant UI as Rep Browser
    participant BFF as Next.js BFF
    participant Redis as Upstash Redis
    participant SF as SF Apex REST / REST
    participant ERP as ERP / Billing

    rect rgb(236, 253, 245)
        Note over UI,ERP: 1. Atomic Order Submission (Concurrency-Safe)
        UI->>BFF: POST /api/v1/order/command (Idempotency-Key + SystemModstamp)
        BFF->>Redis: Check & Acquire Idempotency Lock
        BFF->>SF: POST /apexrest/salesrocket/v1/order-command
        Note over SF: [1] SELECT Quote FOR UPDATE<br/>[2] Verify SystemModstamp (409 if stale)<br/>[3] Validate PO, Clearance & Approvals<br/>[4] Savepoint -> Insert Order + OrderItems<br/>[5] Log Rocket_Action_Log__c
        SF--)ERP: Publish Order_Submitted__e (Async ERP & Provisioning)
        SF-->>BFF: 200 OK (OrderId + Fulfillment Tracker State)
        BFF-->>UI: Update Pipeline Breadcrumb & Show Live Tracker
    end

    rect rgb(254, 249, 231)
        Note over UI,SF: 2. Quick Create Sales & Order Record (#ece8de Drawer)
        UI->>BFF: POST /api/v1/salesforce/records (Mandatory Fields + Lookups)
        BFF->>SF: Zod Validate + POST /sobjects/{SObjectApiName} (User Mode)
        SF-->>BFF: 201 Created (18-char Record Id)
        BFF-->>UI: Show Confirmation Banner + "Open in Salesforce ↗"
    end

```

#### Phase 4: Observability, Load Testing & CI/CD Deployment Pipeline

```
sequenceDiagram
    autonumber
    participant Dev as Developer / GitHub PR
    participant CI as GitHub Actions CI
    participant Web as Vercel / Cloudflare
    participant SF as Salesforce Org
    participant Obs as Sentry & OTel

    Dev->>CI: Push Code / Open Pull Request
    CI->>CI: Run pnpm lint, Zod Typecheck & Vitest
    CI->>Web: Build Next.js Production Bundle & Preview Deploy
    CI->>Web: Run Playwright E2E Suite (Home, Drawer, Order Flow)
    Web->>SF: Execute Live Sandbox Integration Checks
    SF-->>Web: Verify < 3.0s p95 & Governor-Limit Headroom
    CI->>Web: Promote to Production (on main merge)
    Web--)Obs: Stream API/LLM Latency Traces (Alert if p95 > 2.8s)

```

### 14.6 Repository Folder & Bootstrap Structure

#### A. Monorepo Folder Layout

```
sales-rocket/
├── package.json                        # Root pnpm workspace & Turborepo scripts
├── pnpm-workspace.yaml                 # Declares apps/* and packages/*
├── turbo.json                          # Build/test/lint pipeline caching
├── .env.example                        # Template for SF OAuth, LLM, Redis keys
├── .github/
│   └── workflows/
│       └── ci-cd.yml                   # Lint, Vitest, Build & Playwright E2E
├── scripts/
│   └── salesforce-test.http            # VS Code REST Client live org test queries
├── apps/
│   └── web/                            # Next.js 15 App Router (UI + BFF)
│       ├── next.config.ts              # CSP headers, strict server body limits (10MB)
│       ├── tailwind.config.ts          # Sales Rocket color tokens (#0f2942, #dedbd2, #618873, #ece8de)
│       ├── src/
│       │   ├── app/
│       │   │   ├── layout.tsx          # Centered max-w-[1400px] shell & Top Header
│       │   │   ├── page.tsx            # Main Sales Rocket Workspace
│       │   │   └── api/
│       │   │       ├── auth/[...nextauth]/route.ts   # Salesforce OAuth 2.0 PKCE
│       │   │       └── v1/
│       │   │           ├── workspace/init/route.ts   # Composite Batch + Plan Your Day
│       │   │           ├── agent/reason/route.ts     # SSE LLM Reasoning + CRM Graph
│       │   │           ├── salesforce/
│       │   │           │   ├── search/route.ts       # Parameterized SOSL Lookup
│       │   │           │   ├── files/route.ts        # <=10MB File Validation + ContentVersion
│       │   │           │   └── records/route.ts      # Quick Create SObject CRUD
│       │   │           └── order/command/route.ts    # Proxy to Apex REST /order-command
│       │   ├── components/
│       │   │   ├── workspace/
│       │   │   │   ├── PromptCard.tsx                # #dedbd2 prompt + chips + Attach Object
│       │   │   │   ├── NextBestStepCard.tsx          # Headline + Blue/Green/Purple CTAs
│       │   │   │   ├── OrderManagementCard.tsx       # Order Command (#618873) & Standard Flow (#1d6ce0)
│       │   │   │   ├── PipelineBreadcrumb.tsx        # Lead > Opp > Account > Products > Quote > Order
│       │   │   │   ├── BriefingView.tsx              # In-panel Deal Briefing
│       │   │   │   └── LeadsView.tsx                 # In-panel Qualified Leads
│       │   │   ├── drawer/
│       │   │   │   ├── RightRail.tsx                 # 5 vertical tabs (Home, Plan, Sales, Order, SF)
│       │   │   │   ├── DockableDrawer.tsx            # Collapsible + Docked/Floating overlay
│       │   │   │   ├── PlanYourDayTab.tsx            # Time-free LLM priorities & tasks
│       │   │   │   ├── PlaybooksTab.tsx              # Shared renderer for Sales & Order Actions
│       │   │   │   ├── RelatedRecordsList.tsx        # Live CRM cards + Open in Salesforce
│       │   │   │   └── QuickCreateRecord.tsx         # #ece8de mandatory fields + lookups
│       │   │   └── modals/
│       │   │       └── AttachObjectModal.tsx         # Tabbed CRM Lookup + 10MB File Upload
│       │   ├── lib/
│       │   │   ├── salesforce/
│       │   │   │   ├── client.ts                     # HTTP/2 fetch wrapper + token refresh
│       │   │   │   ├── composite.ts                  # Composite Batch & Graph builders
│       │   │   │   └── sosl.ts                       # Safe parameterized search builder
│       │   │   ├── llm/
│       │   │   │   ├── gateway.ts                    # Vercel AI SDK streaming + prompt isolation
│       │   │   │   └── prompts.ts                    # System prompts for Plan/Sales/Order
│       │   │   ├── redis.ts                          # Upstash Redis cache & idempotency helper
│       │   │   └── file-validator.ts                 # Extension, MIME, magic-byte & 10MB guard
│       │   └── store/
│       │       └── useWorkspaceStore.ts              # Zustand store (drawer, active entity, view mode)
│       └── tests/
│           ├── unit/                                 # Vitest unit tests
│           └── e2e/                                  # Playwright E2E specs
└── packages/
    └── shared/                                       # Shared Zod schemas & TypeScript contracts
        ├── package.json
        └── src/
            ├── schemas/
            │   ├── order.schema.ts                   # Pipeline, Gates, OrderCommand payload
            │   ├── quick-create.schema.ts            # Mandatory fields for 8 Sales & Order objects
            │   └── agent.schema.ts                   # Structured LLM response schema
            └── index.ts

```

## 15. Zero-Cost Prototype Infrastructure & Hosting Setup Guide

This section details how to provision and connect the **Recommended Zero-Cost Prototype Stack**:

> **Vercel (or Cloudflare Pages)** + **Upstash Redis** + **Salesforce Developer Edition Org** + **Google Gemini Free Tier** + **GitHub Actions**

### 15.1 Step 1 — Salesforce Developer Edition Org (Free Forever)

1. **Sign Up & Enable My Domain:**

   * Register for a free Developer Edition org at `developer.salesforce.com/signup`.

   * Verify your email, log in, and confirm **My Domain** is active under **Setup → Company Settings → My Domain** (copy your instance URL, e.g., `https://salesrocket-dev-ed.develop.my.salesforce.com`).

2. **Enable Quotes & Orders:**

   * Go to **Setup → Feature Settings → Sales → Quotes → Quote Settings** → click **Enable**.

   * Go to **Setup → Feature Settings → Sales → Order Settings** → verify **Enable Orders** is checked.

3. **Create an External Client App / Connected App (OAuth 2.0 PKCE):**

   * Go to **Setup → Apps → External Client Apps → New External Client App** (or **App Manager → New Connected App**).

   * Name: `Sales Rocket Web Console`.

   * Enable **OAuth Settings** and configure:

     * **Callback URLs** (one per line):

       * `http://localhost:3000/api/auth/callback/salesforce`

       * `https://<your-vercel-app>.vercel.app/api/auth/callback/salesforce`

     * **Selected OAuth Scopes:** `Manage user data via APIs (api)`, `Perform requests at any time (refresh_token, offline_access)`, `Access unique user identifiers (openid)`.

     * **Require Proof Key for Code Exchange (PKCE):** Checked (`Enabled`).

   * Save, wait 2–5 minutes for propagation, and copy the **Consumer Key** (`SALESFORCE_CLIENT_ID`) and **Consumer Secret** (`SALESFORCE_CLIENT_SECRET`).

4. **Configure Custom Objects & Apex REST in Salesforce Setup:**

   * Create `Rocket_Playbook__mdt`, `Rocket_Action_Log__c`, and `Order_Submitted__e` via **Setup → Object Manager / Custom Metadata Types**.

   * Add `SalesRocketOrderRest.cls` and `SalesRocketOrderService.cls` directly in the Salesforce **Developer Console** and assign the `Sales_Rocket_User` permission set to your user.

### 15.2 Step 2 — Upstash Redis (Serverless Free Tier)

1. Sign in at `console.upstash.com` (free tier provides `500,000` commands/month and `256 MB` storage).

2. Click **Create Database**:

   * **Name:** `sales-rocket-cache`

   * **Type:** Regional (select the region closest to your Vercel/Cloudflare deployment, e.g., `us-east-1` or `us-west-1`).

   * **TLS:** Enabled (default).

3. In the database dashboard, copy the REST credentials:

   * `UPSTASH_REDIS_REST_URL`

   * `UPSTASH_REDIS_REST_TOKEN`

4. **Usage in Sales Rocket:** Stores encrypted OAuth session refresh locks, `Rocket_Playbook__mdt` cache (`TTL: 600s`), and `Idempotency-Key` locks (`TTL: 86400s`) with zero TCP connection-pool overhead.

### 15.3 Step 3 — Google Gemini Free Tier (Google AI Studio)

1. Go to `aistudio.google.com` and sign in with a Google account.

2. Navigate to **Get API Key → Create API key** (in a new or existing Google Cloud project).

3. Copy the key into `GOOGLE_GENERATIVE_AI_API_KEY`.

4. **Model Configuration:**

   * Primary fast reasoning model: `gemini-2.5-flash` (keeps BFF LLM synthesis well under the `< 1,600 ms` latency budget).

   * Enforce structured JSON output via Vercel AI SDK `streamObject` + Zod schemas so Next Best Step and Order Command cards render reliably.

   * *Prototype Note:* Free-tier rate limits (RPM/RPD) are sufficient for single-team demos and UAT; upgrade to Pay-as-You-Go billing prior to broad AE rollout.

### 15.4 Step 4 — Frontend & BFF Hosting (Vercel Hobby OR Cloudflare Pages)

#### Option A: Vercel (Recommended for Fastest Next.js 15 + SSE Setup)

1. Push your `sales-rocket` repository to GitHub.

2. Sign in at `vercel.com` (Hobby Plan — Free) → **Add New Project** → import your GitHub repo.

3. Configure **Build & Development Settings**:

   * **Root Directory:** `apps/web`

   * **Framework Preset:** Next.js

   * **Install Command:** `pnpm install`

   * **Build Command:** `pnpm --filter web build`

4. Add **Environment Variables** under **Project Settings → Environment Variables**:

   * `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET`, `SALESFORCE_INSTANCE_URL`

   * `GOOGLE_GENERATIVE_AI_API_KEY`

   * `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

   * `AUTH_SECRET` (generate via `openssl rand -base64 32`)

   * `NEXTAUTH_URL=https://<your-project>.vercel.app`

5. Deploy and copy the production URL back into your Salesforce Connected App Callback URLs.

#### Option B: Cloudflare Pages (Commercial-Friendly Free Tier)

1. Install the OpenNext Cloudflare adapter in `apps/web`:

   ```
   pnpm --filter web add -D @opennextjs/cloudflare wrangler
   
   ```

2. Sign in at `dash.cloudflare.com` → **Workers & Pages → Create → Pages → Connect to Git**.

3. Set Build Command to `pnpm --filter web build:cf`, Output Directory to `apps/web/.open-next/assets`, and add the same Environment Variables under **Settings → Environment Variables**.

4. Add `https://<your-project>.pages.dev/api/auth/callback/salesforce` to your Salesforce Connected App Callback URLs.

### 15.5 Step 5 — GitHub Actions CI/CD (Free Tier)

1. In your GitHub repository, go to **Settings → Secrets and variables → Actions** and add your deployment tokens (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) if deploying via Actions rather than Vercel's native Git integration.

2. Add `.github/workflows/ci-cd.yml`:

   ```
   name: Sales Rocket CI/CD
   on:
     push:
       branches: [main]
     pull_request:
       branches: [main]
   
   jobs:
     web-quality:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: pnpm/action-setup@v4
           with: { version: 9 }
         - uses: actions/setup-node@v4
           with: { node-version: 22, cache: pnpm }
         - run: pnpm install --frozen-lockfile
         - run: pnpm --filter web lint
         - run: pnpm --filter web test -- --run
         - run: pnpm --filter web build
   
   ```