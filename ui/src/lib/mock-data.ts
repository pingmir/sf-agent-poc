// Demo Mode fixtures, ported from docs/sales-rocket/mocks/sales_rocket_interactive_mockup.html.
// Static, typed data only. No network and no Salesforce access.
import type {
  CreateSchemas,
  BriefingDeal,
  CrmLookupItem,
  EntityKey,
  LeadSignal,
  OrderEntity,
  OrderMeta,
  PlanPriority,
  Playbook,
  SfRecord,
  StoreOption,
  WatchItem,
} from "./types";

export const PIPELINE_STEPS = [
  "Lead",
  "Opportunity",
  "Account",
  "Products",
  "Quote",
  "Order"
] as const;

export const ORDER_ENTITIES: Record<EntityKey, OrderEntity> = {
  "acme": {
    "key": "acme",
    "accountName": "Acme Corp",
    "badge": "Acme Corp • Opportunity (Closed Won)",
    "dealValue": "$75,000",
    "dealStatus": "Opportunity: Closed Won",
    "products": "Enterprise Suite (150 seats) + SSO Pack",
    "quoteId": "Not Generated",
    "quoteClearance": "Awaiting Quote",
    "approvalRequired": true,
    "approvalReason": "18% Discount (>15% cap)",
    "approvalStatus": "Pending Quote",
    "orderId": "Not Created",
    "orderStatus": "Not Submitted",
    "stageIndex": 3,
    "workflow": {
      "generateQuote": "active",
      "checkClearance": "pending",
      "submitApprovals": "pending",
      "submitOrder": "pending",
      "seeStatus": "pending"
    },
    "nbsHeadline": "Generate CPQ Quote for Acme Corp ($75K Closed Won) & Request Customer PO from Sarah Jenkins",
    "nbsRationale": "Why: Acme Corp is Closed Won with 150 Enterprise Suite seats + SSO Pack locked in. Generating the Quote now triggers the 18% discount clearance and keeps Q4 booking on track.",
    "emailDesc": "Send Quote preview & PO request instructions to Sarah Jenkins (VP Procurement)",
    "callDesc": "Confirm billing contact & start date on 15-min procurement sync",
    "taskDesc": "Brief Solutions Architect on Acme Corp security questionnaire & onboarding",
    "confidence": "95%",
    "impact": "+$75,000",
    "priority": "High",
    "customOmSummary": null
  },
  "vanguard": {
    "key": "vanguard",
    "accountName": "Vanguard Tech",
    "badge": "Vanguard Tech • Quote Created (Q-2026-8841)",
    "dealValue": "$55,000",
    "dealStatus": "Quote: Q-2026-8841 (Draft)",
    "products": "Platform Renewal (110 seats) + 25 Expansion Seats",
    "quoteId": "Q-2026-8841 (Created ✓)",
    "quoteClearance": "Pending Pricing & Tax Check",
    "approvalRequired": true,
    "approvalReason": "Net-60 Payment Terms",
    "approvalStatus": "Awaiting Clearance",
    "orderId": "Not Created",
    "orderStatus": "Not Submitted",
    "stageIndex": 4,
    "workflow": {
      "generateQuote": "done",
      "checkClearance": "active",
      "submitApprovals": "pending",
      "submitOrder": "pending",
      "seeStatus": "pending"
    },
    "nbsHeadline": "Run Quote Clearance on Q-2026-8841 for Vanguard Tech ($55K) & Route Net-60 Approval",
    "nbsRationale": "Why: Quote Q-2026-8841 is created with PO #VT-4491 attached, but Net-60 terms require automated margin/tax clearance and Finance Controller sign-off before submitting the Order.",
    "emailDesc": "Confirm tax-exempt certificate & billing entity with Priya Nair",
    "callDesc": "Sync with Finance Controller on Vanguard Tech Net-60 approval SLA",
    "taskDesc": "Verify US-West tax code on Vanguard Tech Billing Account",
    "confidence": "93%",
    "impact": "+$55,000",
    "priority": "High",
    "customOmSummary": null
  },
  "apex": {
    "key": "apex",
    "accountName": "Apex Labs",
    "badge": "Apex Labs • Quote Approved (Q-2026-8902)",
    "dealValue": "$92,000",
    "dealStatus": "Quote: Q-2026-8902 (Approved ✓)",
    "products": "Multi-Region Core (200 seats) + SOC2 Residency",
    "quoteId": "Q-2026-8902 (Approved ✓)",
    "quoteClearance": "Cleared ✓ (Pricing & Tax Verified)",
    "approvalRequired": false,
    "approvalReason": "Standard Terms",
    "approvalStatus": "Auto-Approved ✓",
    "orderId": "Ready to Generate",
    "orderStatus": "Ready for Order Submission",
    "stageIndex": 4,
    "workflow": {
      "generateQuote": "done",
      "checkClearance": "done",
      "submitApprovals": "done",
      "submitOrder": "active",
      "seeStatus": "pending"
    },
    "nbsHeadline": "Submit Approved Order for Apex Labs ($92K) — PO #AX-9012 & SOC2 DPA Verified",
    "nbsRationale": "Why: Quote Q-2026-8902 is 100% cleared and auto-approved with PO #AX-9012 on file. Submitting the Order immediately initiates ERP billing and multi-region tenant provisioning.",
    "emailDesc": "Send official Order Confirmation & onboarding kickoff timeline to Marcus Bell",
    "callDesc": "Book 15-min provisioning handoff call with Apex Labs Engineering",
    "taskDesc": "Verify ERP invoice ID syncs back to Salesforce Order within 15 mins",
    "confidence": "98%",
    "impact": "+$92,000",
    "priority": "High",
    "customOmSummary": null
  },
  "tom_lead": {
    "key": "tom_lead",
    "accountName": "Acme Corp (Lead: Tom Vance)",
    "badge": "Tom Vance • Inbound Lead (Security Signal)",
    "dealValue": "$75,000",
    "dealStatus": "Lead: Qualified (Linked to Acme)",
    "products": "Proposed: Enterprise Suite (150 seats) + SSO",
    "quoteId": "Not Generated (Lead Stage)",
    "quoteClearance": "Pending Opportunity Link",
    "approvalRequired": true,
    "approvalReason": "TBD on Quote Creation",
    "approvalStatus": "Not Started",
    "orderId": "Not Created",
    "orderStatus": "Pre-Opportunity",
    "stageIndex": 0,
    "workflow": {
      "generateQuote": "active",
      "checkClearance": "pending",
      "submitApprovals": "pending",
      "submitOrder": "pending",
      "seeStatus": "pending"
    },
    "nbsHeadline": "Convert Tom Vance Signal & Fast-Track Security Sign-Off for Acme Corp ($75K)",
    "nbsRationale": "Why: Tom Vance (Director of IT) downloaded the Enterprise Security Whitepaper yesterday. Linking his technical sign-off directly unlocks Acme Corp Quote generation.",
    "emailDesc": "Follow up with Tom Vance with SOC2 Type II packet & architecture brief",
    "callDesc": "Schedule 15-min IT security Q&A with Tom Vance & Solutions Architect",
    "taskDesc": "Associate Tom Vance as Technical Evaluator on Acme Corp Opportunity",
    "confidence": "91%",
    "impact": "+$75,000",
    "priority": "High",
    "customOmSummary": null
  },
  "northstar": {
    "key": "northstar",
    "accountName": "Northstar Retail",
    "badge": "Northstar Retail • Order Submitted (ORD-99241)",
    "dealValue": "$64,000",
    "dealStatus": "Order: ORD-99241 (Fulfillment)",
    "products": "Commerce Analytics Pro (120 seats)",
    "quoteId": "Q-2026-8710 (Converted ✓)",
    "quoteClearance": "Cleared ✓",
    "approvalRequired": false,
    "approvalReason": "Standard Terms",
    "approvalStatus": "Approved ✓",
    "orderId": "ORD-99241",
    "orderStatus": "Submitted & Provisioning",
    "stageIndex": 5,
    "workflow": {
      "generateQuote": "done",
      "checkClearance": "done",
      "submitApprovals": "done",
      "submitOrder": "done",
      "seeStatus": "active"
    },
    "nbsHeadline": "Monitor Fulfillment for Northstar Retail Order ORD-99241 ($64K) — Tenant Go-Live in 48h",
    "nbsRationale": "Why: Order ORD-99241 is booked and synced to ERP Billing (PO #NS-7782). Tenant provisioning for 120 seats is underway; confirm go-live readiness with Finance & IT.",
    "emailDesc": "Send live provisioning milestone update to Elena Rostova (Director of Finance)",
    "callDesc": "Confirm 15-min go-live check-in with Northstar IT & CSM",
    "taskDesc": "Verify license activation telemetry and close onboarding checklist",
    "confidence": "99%",
    "impact": "$64,000 Booked",
    "priority": "Normal",
    "customOmSummary": null
  }
};

export const ORDER_META: Record<EntityKey, OrderMeta> = {
  "acme": {
    "billingTerms": "Net-30 • PO Pending • US-East Tenant",
    "sla": "Est. Approval SLA: ~3 hrs",
    "approver": "Deal Desk (18% Discount > 15% cap)",
    "poStatus": "Awaiting Customer PO",
    "legalStatus": "MSA Signed ✓ (Redline #2 Pending)",
    "lineItems": [
      {
        "sku": "Enterprise Suite Core (ENT-CORE)",
        "qty": "150 seats",
        "term": "12 mo",
        "discount": "18%",
        "net": "$63,000"
      },
      {
        "sku": "Enterprise SSO & Audit Pack (SEC-SSO)",
        "qty": "1 org",
        "term": "12 mo",
        "discount": "10%",
        "net": "$12,000"
      }
    ]
  },
  "vanguard": {
    "billingTerms": "Net-60 • PO #VT-4491 Attached • US-West",
    "sla": "Est. Finance SLA: ~4 hrs",
    "approver": "Finance Controller (Net-60 Terms)",
    "poStatus": "PO #VT-4491 Verified ✓",
    "legalStatus": "Renewal Addendum Ready ✓",
    "lineItems": [
      {
        "sku": "Platform Annual Renewal (PLT-REN)",
        "qty": "110 seats",
        "term": "12 mo",
        "discount": "8%",
        "net": "$46,200"
      },
      {
        "sku": "Expansion Seat Bundle (PLT-EXP)",
        "qty": "25 seats",
        "term": "12 mo",
        "discount": "12%",
        "net": "$8,800"
      }
    ]
  },
  "apex": {
    "billingTerms": "Net-30 • PO #AX-9012 Verified • EU + US",
    "sla": "Instant Fulfillment Sync",
    "approver": "Auto-Approved (Standard Terms)",
    "poStatus": "PO #AX-9012 Verified ✓",
    "legalStatus": "MSA + SOC2 DPA Signed ✓",
    "lineItems": [
      {
        "sku": "Multi-Region Core (MR-CORE)",
        "qty": "200 seats",
        "term": "12 mo",
        "discount": "5%",
        "net": "$78,000"
      },
      {
        "sku": "SOC2 Compliance & Residency (COMP-EU)",
        "qty": "2 regions",
        "term": "12 mo",
        "discount": "0%",
        "net": "$14,000"
      }
    ]
  },
  "tom_lead": {
    "billingTerms": "Draft Estimate • Pending Opportunity Link",
    "sla": "Convert Lead First",
    "approver": "TBD on Quote Creation",
    "poStatus": "Not Requested (Lead Stage)",
    "legalStatus": "Security Whitepaper Sent",
    "lineItems": [
      {
        "sku": "Proposed: Enterprise Suite (ENT-CORE)",
        "qty": "150 seats",
        "term": "12 mo",
        "discount": "Std",
        "net": "$63,000"
      },
      {
        "sku": "Proposed: SSO & Audit Pack (SEC-SSO)",
        "qty": "1 org",
        "term": "12 mo",
        "discount": "Std",
        "net": "$12,000"
      }
    ]
  },
  "northstar": {
    "billingTerms": "Net-30 • PO #NS-7782 Billed • US-Central",
    "sla": "Provisioning Live",
    "approver": "Approved ✓",
    "poStatus": "PO #NS-7782 Invoiced ✓",
    "legalStatus": "Fully Executed ✓",
    "lineItems": [
      {
        "sku": "Commerce Analytics Pro (COM-PRO)",
        "qty": "120 seats",
        "term": "12 mo",
        "discount": "10%",
        "net": "$64,000"
      }
    ]
  }
};

export const PLAYBOOKS: Playbook[] = [
  {
    "id": 1,
    "title": "1. Q4 Opportunity Analysis (Acme Corp)",
    "desc": "Find opportunities over $50K, analyze touchpoints, suggest next steps",
    "playbookLabel": "Pipeline Acceleration",
    "targetEntityKey": "acme",
    "prompt": "Analyze all open opportunities over $50K for Acme Corp, cross-reference with recent inbound lead activity and contact touchpoints, and recommend the simplified next best steps to move the deal forward.",
    "chips": [
      "#AcmeCorp",
      "> $50K",
      "Open Opportunities",
      "Leads & Contacts",
      "Recent Activity"
    ],
    "reasoned": {
      "nbsHeadline": "Schedule Contract Redline Review with Sarah Jenkins & Generate Acme Corp CPQ Quote ($75K)",
      "nbsRationale": "Acme Corp is Closed Won on commercial scope ($75K) with IT Director Tom Vance downloading the Security Whitepaper yesterday. Generating the Quote and aligning redlines now accelerates booking.",
      "emailDesc": "Draft Email to Sarah: Propose 15-min redline review meeting referencing recent IT engagement",
      "callDesc": "Set up 15-min sync with Sarah Jenkins on contract redlines & security review",
      "taskDesc": "Brief Solutions Architect on Acme Corp security questionnaire requirements",
      "confidence": "94%",
      "impact": "+$75,000",
      "priority": "High",
      "omSummary": "Opportunity Intelligence: Acme Corp ($75K) products are finalized. Generate CPQ Quote now to initiate 18% discount clearance."
    }
  },
  {
    "id": 2,
    "title": "2. Lead Engagement & Touchpoints",
    "desc": "Analyze recent inbound leads and contact activity for active deals",
    "playbookLabel": "Lead Engagement",
    "targetEntityKey": "tom_lead",
    "prompt": "Inspect all recent inbound lead engagement and whitepaper downloads linked to my open Q4 accounts and identify the highest-leverage technical buyer to contact today.",
    "chips": [
      "#InboundLeads",
      "Security Whitepaper",
      "Technical Buyers",
      "AcmeCorp"
    ],
    "reasoned": {
      "nbsHeadline": "Engage IT Director Tom Vance Immediately — Security Whitepaper Download Unblocks $75K Deal",
      "nbsRationale": "Tom Vance downloaded the Enterprise Security Whitepaper 18 hours ago, signaling active technical evaluation. Converting his inquiry into a formal security sign-off clears Acme Corp for Quote execution.",
      "emailDesc": "Send Tom Vance SOC2 Type II summary & offer 15-min architecture walkthrough",
      "callDesc": "Schedule technical security Q&A with Tom Vance & Solutions Architect",
      "taskDesc": "Link Tom Vance as Technical Evaluator on Acme Corp Opportunity in Salesforce",
      "confidence": "92%",
      "impact": "+$75,000",
      "priority": "High",
      "omSummary": "Lead signal matched to Acme Corp ($75K). Convert technical engagement and proceed to Quote Generation."
    }
  },
  {
    "id": 3,
    "title": "3. Pipeline Forecast & Risk Optimization",
    "desc": "Assess risk factors, idle deals, and slip probability for deals >$50K",
    "playbookLabel": "Forecast & Risk",
    "targetEntityKey": "vanguard",
    "prompt": "Evaluate my Q4 pipeline over $50K for slip risk, stalled approval gates, and commercial blockers, and rank the fastest interventions to protect forecast attainment.",
    "chips": [
      "#Q4Forecast",
      "Slip Risk",
      "VanguardTech",
      "Approval SLA"
    ],
    "reasoned": {
      "nbsHeadline": "De-Risk Vanguard Tech ($55K) — Clear Quote Q-2026-8841 Before Finance Net-60 Cutoff",
      "nbsRationale": "Vanguard Tech carries the highest near-term slip risk due to unstarted Quote Clearance on Net-60 terms. Running Clearance today keeps Finance Controller approval inside the 4-hour SLA.",
      "emailDesc": "Send renewal & expansion confirmation summary to Priya Nair (Head of RevOps)",
      "callDesc": "Align with Finance Controller on Vanguard Tech Net-60 approval path",
      "taskDesc": "Upload signed PO #VT-4491 and renewal addendum to Quote Q-2026-8841",
      "confidence": "95%",
      "impact": "+$55,000",
      "priority": "High",
      "omSummary": "Forecast Risk Alert: Vanguard Tech Quote Q-2026-8841 needs Clearance now to avoid missing Q4 Finance cutoff."
    }
  },
  {
    "id": 4,
    "title": "4. Key Stakeholder & Decision Maker Mapping",
    "desc": "Identify VP & C-level buying committee gaps across open deals",
    "playbookLabel": "Stakeholder Mapping",
    "targetEntityKey": "acme",
    "prompt": "Map the buying committee for Acme Corp ($75K), highlight missing executive or procurement touchpoints, and recommend targeted outreach.",
    "chips": [
      "#AcmeCorp",
      "Buying Committee",
      "Procurement",
      "IT Security"
    ],
    "reasoned": {
      "nbsHeadline": "Bridge Procurement (Sarah Jenkins) & IT Security (Tom Vance) on Acme Corp ($75K)",
      "nbsRationale": "Buying committee analysis shows strong Procurement alignment with Sarah Jenkins, but IT Security (Tom Vance) has not yet been looped into the contract redline thread.",
      "emailDesc": "Send joint Procurement + IT Security kickoff note to Sarah Jenkins & Tom Vance",
      "callDesc": "Book 20-min joint alignment call with Sarah, Tom, and Solutions Architect",
      "taskDesc": "Update OpportunityContactRole records for Acme Corp buying committee",
      "confidence": "91%",
      "impact": "+$75,000",
      "priority": "Medium",
      "omSummary": "Stakeholder gap identified: Confirm PO owner (Sarah Jenkins) while generating the CPQ Quote for Acme Corp."
    }
  },
  {
    "id": 5,
    "title": "5. Contract Redline & Procurement Readiness",
    "desc": "Analyze contract terms, redline bottlenecks, and legal readiness",
    "playbookLabel": "Contract & Procurement",
    "targetEntityKey": "vanguard",
    "prompt": "Review contract terms, non-standard payment clauses, and procurement readiness for Vanguard Tech ($55K) and recommend actions to accelerate sign-off.",
    "chips": [
      "#VanguardTech",
      "Net-60 Terms",
      "PO #VT-4491",
      "Renewal Addendum"
    ],
    "reasoned": {
      "nbsHeadline": "Finalize Vanguard Tech Net-60 Commercial Clearance & Lock Renewal Addendum ($55K)",
      "nbsRationale": "Vanguard Tech PO #VT-4491 and Renewal Addendum are verified. The only remaining procurement gate is clearing the bundled expansion pricing and securing Finance Controller sign-off.",
      "emailDesc": "Share redline-free Renewal Addendum & Net-60 confirmation with Priya Nair",
      "callDesc": "Hold 10-min deal desk sync to expedite Finance Controller approval",
      "taskDesc": "Verify Net-60 justification memo is attached to Quote Q-2026-8841",
      "confidence": "96%",
      "impact": "+$55,000",
      "priority": "High",
      "omSummary": "Procurement Readiness: PO & Legal are green. Run Quote Clearance on Q-2026-8841 to unlock Finance routing."
    }
  },
  {
    "id": 6,
    "title": "6. Cross-Sell & Expansion Discovery",
    "desc": "Identify upsell seat bundles & add-on modules across active accounts",
    "playbookLabel": "Expansion Discovery",
    "targetEntityKey": "vanguard",
    "prompt": "Analyze seat utilization and add-on fit across my renewal accounts to surface high-probability cross-sell bundles before Order submission.",
    "chips": [
      "#Expansion",
      "Seat Bundle",
      "VanguardTech",
      "ACV Uplift"
    ],
    "reasoned": {
      "nbsHeadline": "Lock +25 Expansion Seats (+$8.8K ACV) Inside Vanguard Tech Quote Q-2026-8841",
      "nbsRationale": "Vanguard Tech RevOps viewed the seat expansion calculator twice this week. Keeping the 25-seat expansion bundled into Quote Q-2026-8841 increases deal value to $55K with zero extra legal cycle.",
      "emailDesc": "Send ROI breakdown for the 25-seat expansion bundle to Priya Nair",
      "callDesc": "Confirm final seat count before locking Quote Q-2026-8841 clearance",
      "taskDesc": "Validate 12% expansion bundle discount against 2026 Pricebook floor",
      "confidence": "90%",
      "impact": "+$8,800 ACV",
      "priority": "Medium",
      "omSummary": "Expansion bundled into Q-2026-8841 (110 renewal + 25 expansion seats). Run Quote Clearance to verify margin."
    }
  },
  {
    "id": 7,
    "title": "7. Account Health & Escalation Review",
    "desc": "Review support cases, fulfillment milestones, and active risk flags",
    "playbookLabel": "Account Health",
    "targetEntityKey": "northstar",
    "prompt": "Check account health, open support escalations, and active Order fulfillment milestones for Northstar Retail ($64K).",
    "chips": [
      "#NorthstarRetail",
      "Account Health",
      "ORD-99241",
      "Provisioning"
    ],
    "reasoned": {
      "nbsHeadline": "Northstar Retail Health Strong — Confirm Order ORD-99241 Provisioning Go-Live ($64K)",
      "nbsRationale": "Zero open P1/P2 support cases and PO #NS-7782 is invoiced cleanly. Order ORD-99241 is in active Tenant Provisioning with go-live scheduled in 48 hours.",
      "emailDesc": "Send proactive go-live readiness note to Elena Rostova (Director of Finance)",
      "callDesc": "Schedule 15-min onboarding handoff with Northstar IT & Customer Success",
      "taskDesc": "Confirm 120 Commerce Analytics Pro licenses activate on schedule",
      "confidence": "98%",
      "impact": "$64,000 Booked",
      "priority": "Normal",
      "omSummary": "Account healthy & Order ORD-99241 active in Fulfillment. Click \"See Order Status\" to review live provisioning."
    }
  },
  {
    "id": 8,
    "title": "8. Competitive Intel & Battlecards",
    "desc": "Win-loss patterns, competitor positioning, and close urgency",
    "playbookLabel": "Competitive Intel",
    "targetEntityKey": "apex",
    "prompt": "Surface competitive displacement risks and winning differentiators for Apex Labs ($92K Multi-Region Rollout) and recommend closing actions.",
    "chips": [
      "#ApexLabs",
      "Competitive Intel",
      "SOC2 EU Residency",
      "Q-2026-8902"
    ],
    "reasoned": {
      "nbsHeadline": "Pre-Empt Competitor Counter-Offer — Submit Approved Apex Labs Order ($92K)",
      "nbsRationale": "Win-loss telemetry shows competitors frequently undercut multi-region deals during the gap between Quote approval and Order submission. Quote Q-2026-8902 is already cleared and PO #AX-9012 is verified—submit the Order immediately.",
      "emailDesc": "Send multi-region security advantage summary & order confirmation to Marcus Bell",
      "callDesc": "Confirm immediate provisioning slot with Apex Labs VP Engineering",
      "taskDesc": "Log competitive win notes (SOC2 EU residency differentiator) in Salesforce",
      "confidence": "97%",
      "impact": "+$92,000",
      "priority": "High",
      "omSummary": "Competitive urgency: Quote Q-2026-8902 is fully cleared with PO #AX-9012 attached. Submit Order now to prevent competitor re-engagement."
    }
  }
];

export const ORDER_PLAYBOOKS: Playbook[] = [
  {
    "id": 101,
    "title": "1. Quote Generation & CPQ Sync",
    "desc": "Build CPQ Quote from Closed Won Opportunity & lock configured SKUs",
    "playbookLabel": "Order: Quote Generation",
    "targetEntityKey": "acme",
    "prompt": "Verify configured products, seat counts, and discount thresholds for Acme Corp ($75K Closed Won) and prepare a clean CPQ Quote package ready for pricing clearance.",
    "chips": [
      "#AcmeCorp",
      "CPQ Quote",
      "150 Seats + SSO",
      "Closed Won"
    ],
    "reasoned": {
      "nbsHeadline": "Generate CPQ Quote for Acme Corp ($75K) with Pre-Validated SKU & Discount Rules",
      "nbsRationale": "Order Actions verified 150 Enterprise Suite seats + SSO Pack against the 2026 Enterprise Pricebook. Generating the Quote now auto-flags the 18% discount for fast-track Deal Desk review.",
      "emailDesc": "Send Quote preview & PO request instructions to Sarah Jenkins",
      "callDesc": "Confirm billing contact & start date on 10-min procurement call",
      "taskDesc": "Attach signed MSA to Acme Corp Account before Quote activation",
      "confidence": "97%",
      "impact": "+$75,000",
      "priority": "High",
      "omSummary": "CPQ Pre-Check Passed: SKUs and 12-month term validated. Click \"Generate Quote\" to create the official Quote record and unlock Clearance."
    }
  },
  {
    "id": 102,
    "title": "2. Pricing, Margin & Tax Clearance",
    "desc": "Validate pricebook rules, regional tax codes, and margin floor",
    "playbookLabel": "Order: Quote Clearance",
    "targetEntityKey": "vanguard",
    "prompt": "Run pricing floor, bundle discount, and regional tax clearance checks on Vanguard Tech Quote Q-2026-8841 ($55K) and highlight any blockers.",
    "chips": [
      "#VanguardTech",
      "Quote: Q-2026-8841",
      "Tax & Margin",
      "Clearance"
    ],
    "reasoned": {
      "nbsHeadline": "Execute Quote Clearance on Vanguard Tech (Q-2026-8841) to Verify Tax & Margin",
      "nbsRationale": "Bundled renewal (110 seats) + expansion (25 seats) clears the 72% gross margin floor, and US-West tax nexus is confirmed. Running Clearance now moves Q-2026-8841 directly to Finance Net-60 approval.",
      "emailDesc": "Confirm tax-exempt certificate & billing address with Priya Nair",
      "callDesc": "Sync with Deal Desk on bundled renewal + expansion pricing structure",
      "taskDesc": "Verify US-West tax jurisdiction code on Vanguard Tech Billing Account",
      "confidence": "96%",
      "impact": "+$55,000",
      "priority": "High",
      "omSummary": "Margin & tax pre-check looks healthy for Q-2026-8841. Run \"Quote Clearance\" to lock pricing validation and enable Finance routing."
    }
  },
  {
    "id": 103,
    "title": "3. Deal Desk & Finance Approval Routing",
    "desc": "Route non-standard discounts, Net-60 terms, and legal exceptions",
    "playbookLabel": "Order: Approval Routing",
    "targetEntityKey": "vanguard",
    "prompt": "Inspect approval policies triggered by Vanguard Tech Quote Q-2026-8841 (Net-60 payment terms) and prepare an executive justification brief for Finance.",
    "chips": [
      "#VanguardTech",
      "Net-60 Terms",
      "Finance Approval",
      "SLA: 4h"
    ],
    "reasoned": {
      "nbsHeadline": "Route Vanguard Tech Quote Q-2026-8841 to Finance Controller with Net-60 Justification",
      "nbsRationale": "Vanguard Tech has a 3-year on-time payment history and +25 seat expansion (+$8.8K ACV). Submitting this justification with the approval request reduces Finance Controller turnaround to under 4 hours.",
      "emailDesc": "Send Finance Controller concise Net-60 justification & payment history",
      "callDesc": "Schedule 5-min escalation huddle with Finance if unapproved by EOD",
      "taskDesc": "Attach PO #VT-4491 and renewal addendum to ProcessInstance approval",
      "confidence": "95%",
      "impact": "+$55,000",
      "priority": "High",
      "omSummary": "Approval policy triggered: Net-60 terms require Finance Controller sign-off. Complete Clearance and route approvals to unlock Order submission."
    }
  },
  {
    "id": 104,
    "title": "4. PO, Billing & Legal Gate Verification",
    "desc": "Audit Customer PO, MSA/DPA signatures, and tax billing entity",
    "playbookLabel": "Order: PO & Legal Audit",
    "targetEntityKey": "apex",
    "prompt": "Audit PO #AX-9012, signed MSA/SOC2 DPA, and multi-region billing entities for Apex Labs ($92K) to confirm zero fulfillment hold risks.",
    "chips": [
      "#ApexLabs",
      "PO #AX-9012",
      "MSA + SOC2 DPA",
      "Zero Holds"
    ],
    "reasoned": {
      "nbsHeadline": "PO #AX-9012 & Legal Docs Verified — Ready to Submit Apex Labs Order ($92K)",
      "nbsRationale": "All 4 commercial and legal gates passed: PO #AX-9012 matches Quote Q-2026-8902 to the dollar ($92,000), Net-30 terms are standard, and EU/US SOC2 DPA is countersigned.",
      "emailDesc": "Confirm PO receipt and expected tenant delivery date with Marcus Bell",
      "callDesc": "Book 15-min handoff call with Apex Labs Procurement & Fulfillment Ops",
      "taskDesc": "Archive countersigned SOC2 DPA under Apex Labs Account Files",
      "confidence": "99%",
      "impact": "+$92,000",
      "priority": "High",
      "omSummary": "All PO, billing entity, and legal signature gates are green. Click \"Submit Order\" to push Apex Labs ($92K) to Fulfillment."
    }
  },
  {
    "id": 105,
    "title": "5. Order Submission & ERP Handoff",
    "desc": "Convert Approved Quote to Order and sync to Billing & ERP",
    "playbookLabel": "Order: Submit & Sync",
    "targetEntityKey": "apex",
    "prompt": "Validate final payload for Apex Labs Approved Quote Q-2026-8902 and prepare idempotent Order submission to Salesforce Order Management & ERP.",
    "chips": [
      "#ApexLabs",
      "Quote: Q-2026-8902",
      "Submit Order",
      "ERP Sync"
    ],
    "reasoned": {
      "nbsHeadline": "Submit Approved Quote Q-2026-8902 as Final Order for Apex Labs ($92K)",
      "nbsRationale": "Quote Q-2026-8902 is locked, cleared, and approved. Submitting the Order now creates the Salesforce Order + OrderItems atomically and dispatches the ERP billing & provisioning event.",
      "emailDesc": "Send official Order Confirmation & onboarding timeline to Marcus Bell",
      "callDesc": "Confirm multi-region provisioning window with Apex Labs Engineering",
      "taskDesc": "Verify ERP invoice ID syncs back to Salesforce Order within 15 mins",
      "confidence": "98%",
      "impact": "+$92,000",
      "priority": "High",
      "omSummary": "Ready for Order Submission: Quote Q-2026-8902 is 100% cleared. Click \"Submit Order\" to generate the Order ID and start provisioning."
    }
  },
  {
    "id": 106,
    "title": "6. Fulfillment & Provisioning Watch",
    "desc": "Track active Order status, ERP billing sync, and tenant go-live",
    "playbookLabel": "Order: Fulfillment Watch",
    "targetEntityKey": "northstar",
    "prompt": "Check live fulfillment milestones, ERP invoice sync, and tenant provisioning status for Northstar Retail Order ORD-99241 ($64K).",
    "chips": [
      "#NorthstarRetail",
      "Order: ORD-99241",
      "Fulfillment",
      "Provisioning"
    ],
    "reasoned": {
      "nbsHeadline": "Order ORD-99241 On Track — Confirm Northstar Retail Tenant Activation",
      "nbsRationale": "Order ORD-99241 ($64K) is received and synced with ERP Billing (PO #NS-7782). Tenant provisioning for 120 Commerce Analytics Pro seats is active with go-live scheduled within 48 hours.",
      "emailDesc": "Send live provisioning milestone update to Elena Rostova (Finance)",
      "callDesc": "Schedule 15-min go-live confirmation call with Northstar IT & CSM",
      "taskDesc": "Verify license activation telemetry and mark onboarding complete",
      "confidence": "99%",
      "impact": "$64,000 Booked",
      "priority": "Normal",
      "omSummary": "Order ORD-99241 is active in Fulfillment. Use \"See Order Status\" to inspect real-time Billing, ERP, and Tenant Provisioning stages."
    }
  }
];

export const SALESFORCE_RECORDS: SfRecord[] = [
  {
    "entityKey": "acme",
    "type": "Opportunity",
    "name": "Acme Corp - Enterprise Software Upgrade",
    "line1": "$75,000 • Closed Won (Needs Quote)",
    "line2": "Close Date: Dec 20, 2026 • Probability: 100%",
    "cta": "Open Opportunity ↗"
  },
  {
    "entityKey": "acme",
    "type": "Account",
    "name": "Acme Corp (Parent)",
    "line1": "ARR: $120,000 • Enterprise Gold",
    "line2": "Order Ready • Click card to load Order Mgmt",
    "cta": "Open Account ↗"
  },
  {
    "entityKey": "vanguard",
    "type": "Quote",
    "name": "Q-2026-8841 — Vanguard Tech Renewal",
    "line1": "$55,000 • Quote Created • Pending Clearance",
    "line2": "Net-60 Terms • Approval Required",
    "cta": "Open Quote ↗"
  },
  {
    "entityKey": "tom_lead",
    "type": "Lead",
    "name": "Tom Vance",
    "line1": "Director of IT Infrastructure",
    "line2": "Activity: Downloaded Security Whitepaper",
    "cta": "Open Lead ↗"
  },
  {
    "entityKey": "apex",
    "type": "Opportunity",
    "name": "Apex Labs - Multi-Region Rollout",
    "line1": "$92,000 • Quote Q-2026-8902 Approved",
    "line2": "Ready for Order Submission",
    "cta": "Open Opportunity ↗"
  }
];

export const CRM_LOOKUP_DATA: CrmLookupItem[] = [
  {
    "entityKey": "acme",
    "category": "Opportunity",
    "label": "Acme Corp - Enterprise Software Upgrade ($75K • Closed Won)",
    "chip": "Opportunity: Acme Upgrade"
  },
  {
    "entityKey": "vanguard",
    "category": "Quote",
    "label": "Vanguard Tech - Quote Q-2026-8841 ($55K • Pending Clearance)",
    "chip": "Quote: Q-2026-8841"
  },
  {
    "entityKey": "apex",
    "category": "Opportunity",
    "label": "Apex Labs - Multi-Region Rollout ($92K • Quote Approved)",
    "chip": "Opportunity: Apex Rollout"
  },
  {
    "entityKey": "acme",
    "category": "Account",
    "label": "Acme Corp (Parent — Enterprise Gold)",
    "chip": "Account: Acme Corp"
  },
  {
    "entityKey": "vanguard",
    "category": "Account",
    "label": "Vanguard Tech (Enterprise)",
    "chip": "Account: Vanguard Tech"
  },
  {
    "entityKey": "tom_lead",
    "category": "Lead",
    "label": "Tom Vance — Director of IT Infrastructure",
    "chip": "Lead: Tom Vance"
  },
  {
    "entityKey": "northstar",
    "category": "Order",
    "label": "Northstar Retail — Order ORD-99241 (Provisioning)",
    "chip": "Order: ORD-99241"
  }
];

export const SF_OBJECT_STORE: Record<string, StoreOption[]> = {
  "Account": [
    {
      "id": "001gK00001ACME01",
      "label": "Acme Corp (Parent)"
    },
    {
      "id": "001gK00001VANG02",
      "label": "Vanguard Tech"
    },
    {
      "id": "001gK00001APEX03",
      "label": "Apex Labs"
    },
    {
      "id": "001gK00001NRTH04",
      "label": "Northstar Retail"
    }
  ],
  "Contact": [
    {
      "id": "003gK00001SARH01",
      "label": "Sarah Jenkins (Acme Corp)"
    },
    {
      "id": "003gK00001PRIY02",
      "label": "Priya Nair (Vanguard Tech)"
    },
    {
      "id": "003gK00001MARC03",
      "label": "Marcus Bell (Apex Labs)"
    }
  ],
  "Opportunity": [
    {
      "id": "006gK00001ACME01",
      "label": "Acme Corp - Enterprise Software Upgrade ($75K)"
    },
    {
      "id": "006gK00001VANG02",
      "label": "Vanguard Tech - Annual Platform Renewal ($55K)"
    },
    {
      "id": "006gK00001APEX03",
      "label": "Apex Labs - Multi-Region Rollout ($92K)"
    }
  ],
  "Quote": [
    {
      "id": "0Q0gK00001VANG01",
      "label": "Q-2026-8841 — Vanguard Tech Renewal"
    },
    {
      "id": "0Q0gK00001APEX02",
      "label": "Q-2026-8902 — Apex Labs Rollout"
    }
  ],
  "Order": [
    {
      "id": "801gK00001NRTH01",
      "label": "ORD-99241 — Northstar Retail ($64K)"
    }
  ],
  "Product2": [
    {
      "id": "01tgK00001PROD01",
      "label": "Enterprise Suite Core (ENT-CORE)"
    },
    {
      "id": "01tgK00001PROD02",
      "label": "Enterprise SSO & Audit Pack (SEC-SSO)"
    },
    {
      "id": "01tgK00001PROD03",
      "label": "Multi-Region Core (MR-CORE)"
    },
    {
      "id": "01tgK00001PROD04",
      "label": "Commerce Analytics Pro (COM-PRO)"
    }
  ]
};

export const SF_ID_PREFIX: Record<string, string> = {
  "Account": "001",
  "Contact": "003",
  "Lead": "00Q",
  "Opportunity": "006",
  "Task": "00T",
  "Quote": "0Q0",
  "Order": "801",
  "OrderItem": "802"
};

export const SF_CREATE_SCHEMAS: CreateSchemas = {
  "Account": [
    {
      "name": "Name",
      "label": "Account Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Globex Corporation"
    },
    {
      "name": "Tier",
      "label": "Account Tier",
      "type": "select",
      "required": true,
      "options": [
        "Enterprise Gold",
        "Enterprise",
        "Mid-Market"
      ]
    },
    {
      "name": "ParentId",
      "label": "Parent Account (Relationship)",
      "type": "lookup",
      "lookupObject": "Account",
      "required": false
    }
  ],
  "Contact": [
    {
      "name": "FirstName",
      "label": "First Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Jordan"
    },
    {
      "name": "LastName",
      "label": "Last Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Patel"
    },
    {
      "name": "Email",
      "label": "Work Email",
      "type": "email",
      "required": true,
      "placeholder": "jordan.patel@company.com"
    },
    {
      "name": "AccountId",
      "label": "Account (Relationship)",
      "type": "lookup",
      "lookupObject": "Account",
      "required": true
    }
  ],
  "Lead": [
    {
      "name": "FirstName",
      "label": "First Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Maya"
    },
    {
      "name": "LastName",
      "label": "Last Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Lin"
    },
    {
      "name": "Company",
      "label": "Company",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Nimbus Cloud Inc."
    },
    {
      "name": "Status",
      "label": "Lead Status",
      "type": "select",
      "required": true,
      "options": [
        "Open - Not Contacted",
        "Working - Contacted",
        "Qualified"
      ]
    }
  ],
  "Opportunity": [
    {
      "name": "Name",
      "label": "Opportunity Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Acme Corp - Q1 Expansion"
    },
    {
      "name": "AccountId",
      "label": "Account (Relationship)",
      "type": "lookup",
      "lookupObject": "Account",
      "required": true
    },
    {
      "name": "ContactId",
      "label": "Primary Contact (Relationship)",
      "type": "lookup",
      "lookupObject": "Contact",
      "required": false
    },
    {
      "name": "Amount",
      "label": "Amount (USD)",
      "type": "number",
      "required": true,
      "placeholder": "e.g., 65000"
    },
    {
      "name": "StageName",
      "label": "Stage",
      "type": "select",
      "required": true,
      "options": [
        "Qualification",
        "Proposal/Price Quote",
        "Negotiation/Review",
        "Closed Won"
      ]
    },
    {
      "name": "CloseDate",
      "label": "Close Date",
      "type": "date",
      "required": true,
      "defaultValue": "2026-12-31"
    }
  ],
  "Task": [
    {
      "name": "Subject",
      "label": "Task Subject",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Follow up on PO signature"
    },
    {
      "name": "WhatId",
      "label": "Related Opportunity (Relationship)",
      "type": "lookup",
      "lookupObject": "Opportunity",
      "required": true
    },
    {
      "name": "Priority",
      "label": "Priority",
      "type": "select",
      "required": true,
      "options": [
        "High",
        "Normal"
      ]
    },
    {
      "name": "Status",
      "label": "Status",
      "type": "select",
      "required": true,
      "options": [
        "Not Started",
        "In Progress",
        "Completed"
      ]
    }
  ],
  "Quote": [
    {
      "name": "Name",
      "label": "Quote Name",
      "type": "text",
      "required": true,
      "placeholder": "e.g., Q-2026-9015 Acme Enterprise"
    },
    {
      "name": "OpportunityId",
      "label": "Opportunity (Relationship)",
      "type": "lookup",
      "lookupObject": "Opportunity",
      "required": true
    },
    {
      "name": "Status",
      "label": "Quote Status",
      "type": "select",
      "required": true,
      "options": [
        "Draft",
        "Needs Review",
        "Approved"
      ]
    },
    {
      "name": "ExpirationDate",
      "label": "Expiration Date",
      "type": "date",
      "required": true,
      "defaultValue": "2027-01-15"
    }
  ],
  "Order": [
    {
      "name": "AccountId",
      "label": "Account (Relationship)",
      "type": "lookup",
      "lookupObject": "Account",
      "required": true
    },
    {
      "name": "QuoteId",
      "label": "Approved Quote (Relationship)",
      "type": "lookup",
      "lookupObject": "Quote",
      "required": true
    },
    {
      "name": "PoNumber",
      "label": "PO Number",
      "type": "text",
      "required": true,
      "placeholder": "e.g., PO-2026-5510"
    },
    {
      "name": "EffectiveDate",
      "label": "Order Start Date",
      "type": "date",
      "required": true,
      "defaultValue": "2026-12-15"
    },
    {
      "name": "Status",
      "label": "Order Status",
      "type": "select",
      "required": true,
      "options": [
        "Draft",
        "Activated"
      ]
    }
  ],
  "OrderItem": [
    {
      "name": "OrderId",
      "label": "Order (Relationship)",
      "type": "lookup",
      "lookupObject": "Order",
      "required": true
    },
    {
      "name": "Product2Id",
      "label": "Product / SKU (Relationship)",
      "type": "lookup",
      "lookupObject": "Product2",
      "required": true
    },
    {
      "name": "Quantity",
      "label": "Quantity",
      "type": "number",
      "required": true,
      "placeholder": "e.g., 50"
    },
    {
      "name": "UnitPrice",
      "label": "Unit Price (USD)",
      "type": "number",
      "required": true,
      "placeholder": "e.g., 420"
    }
  ]
};

// ---------- Plan Your Day, Briefing and Leads (time-free) ----------

export const PLAN_FOCUS =
  "Generate Quote for Acme Corp ($75K Closed Won) and complete clearance on Vanguard Tech ($55K) to protect Q4 attainment.";

export const PLAN_KPIS = [
  { value: "$222K", label: "At Stake" },
  { value: "5 Deals", label: "Active" },
  { value: "3 Risks", label: "Watchlist" },
] as const;

export const PLAN_PRIORITIES: PlanPriority[] = [
  {
    title: "Acme Corp — Closed Won • Needs Quote",
    detail: "$75K • Products locked • Ready for Quote",
    entityKey: "acme",
  },
  {
    title: "Vanguard Tech — Quote Created",
    detail: "$55K • Q-2026-8841 • Clearance & Approvals",
    entityKey: "vanguard",
  },
  {
    title: "Apex Labs — Quote Approved",
    detail: "$92K • PO #AX-9012 • Ready to Submit Order",
    entityKey: "apex",
  },
];

export const PLAN_TASKS: string[] = [
  "Send Acme Corp Quote preview & PO request to Sarah Jenkins",
  "Run Quote Clearance on Vanguard Tech Q-2026-8841",
  "Submit approved Order for Apex Labs ($92K)",
  "Review 4 inbound qualified SDR lead signals",
];

export const PLAN_WATCHLIST: WatchItem[] = [
  { label: "Acme Corp ($75K)", note: "Needs Quote", entityKey: "acme" },
  { label: "Vanguard Tech ($55K)", note: "Clearance pending", entityKey: "vanguard" },
  { label: "Northstar Retail ($64K)", note: "Order provisioning", entityKey: "northstar" },
];

export const BRIEFING_DEALS: BriefingDeal[] = [
  {
    title: "Acme Corp — Enterprise Software Upgrade ($75,000)",
    detail: "Stage: Closed Won • Products locked • Ready for CPQ Quote generation.",
    entityKey: "acme",
    prompt:
      "Analyze Acme Corp - Enterprise Software Upgrade ($75,000, Closed Won) and recommend the fastest path to a cleared CPQ Quote.",
  },
  {
    title: "Vanguard Tech — Annual Platform Renewal ($55,000)",
    detail: "Stage: Quote Created (Q-2026-8841) • Needs Quote Clearance & Finance Net-60 approval.",
    entityKey: "vanguard",
    prompt:
      "Analyze Vanguard Tech - Annual Platform Renewal ($55,000, Quote Q-2026-8841) and outline the clearance and Net-60 approval steps.",
  },
  {
    title: "Apex Labs — Multi-Region Rollout ($92,000)",
    detail: "Stage: Quote Approved (Q-2026-8902) • PO #AX-9012 verified • Ready to Submit Order.",
    entityKey: "apex",
    prompt:
      "Analyze Apex Labs - Multi-Region Rollout ($92,000, Quote Q-2026-8902 approved) and confirm the order is ready to submit.",
  },
];

export const BRIEFING_HIGHLIGHTS = [
  { label: "At-Risk Pipeline", value: "$222,000", note: "3 deals needing immediate follow-up" },
  { label: "Strongest Buying Signal", value: "Acme Corp ($75K)", note: "IT Director downloaded Security Whitepaper" },
  { label: "Fastest Close Path", value: "Vanguard Tech ($55K)", note: "Renewal terms verbalized; send DocuSign" },
] as const;

export const LEAD_SIGNALS: LeadSignal[] = [
  {
    name: "Tom Vance",
    role: "Director of IT Infrastructure, Acme Corp",
    signal: "Downloaded Enterprise Security Whitepaper • Linked to open $75K Opportunity",
    entityKey: "tom_lead",
  },
  {
    name: "Priya Nair",
    role: "Head of RevOps, Vanguard Tech",
    signal: "Viewed Pricing & Seat Expansion Calculator • High renewal expansion intent",
    entityKey: "vanguard",
  },
  {
    name: "Marcus Bell",
    role: "VP Engineering, Apex Labs",
    signal: "Requested SOC2 Type II report • Key technical evaluator for $92K deal",
    entityKey: "apex",
  },
  {
    name: "Elena Rostova",
    role: "Director of Finance, Northstar Retail",
    signal: "Order Submitted — Active provisioning & finance onboarding",
    entityKey: "northstar",
  },
];

export const CURRENT_USER = "Alex Mercer";
export const ORG_BADGE = "Connected to SF Org #4928";
