// Quote-to-Cash transitions for Order Management. Pure functions: the store
// calls these, the LLM never decides gate state (see CLAUDE.md).
import { ORDER_META } from "./mock-data";
import type { OrderEntity, OrderMeta, WorkflowKey } from "./types";

export interface ActionResult {
  entity: OrderEntity;
  toast: string;
  blocked: boolean;
  /** true or false forces the fulfillment panel; undefined leaves it as is. */
  showStatus?: boolean;
}

export type Rand = () => number;

const num = (base: number, span: number, rand: Rand) => Math.floor(base + rand() * span);

export function applyOrderAction(
  src: OrderEntity,
  action: WorkflowKey,
  rand: Rand = Math.random,
): ActionResult {
  const e: OrderEntity = { ...src, workflow: { ...src.workflow }, customOmSummary: null };
  const blocked = (toast: string): ActionResult => ({ entity: src, toast, blocked: true });

  switch (action) {
    case "generateQuote": {
      const q = `Q-2026-${num(8910, 80, rand)}`;
      e.quoteId = `${q} (Created ✓)`;
      e.quoteClearance = "Ready for Clearance Check";
      e.stageIndex = Math.max(e.stageIndex, 4);
      e.badge = `${e.accountName} • Quote Created (${q})`;
      e.dealStatus = `Quote: ${q} (Draft)`;
      e.workflow.generateQuote = "done";
      e.workflow.checkClearance = "active";
      e.nbsHeadline = `Run Quote Clearance on ${q} for ${e.accountName} (${e.dealValue})`;
      e.nbsRationale = `Why: ${q} has been generated with configured products. Run automated Pricing & Tax Clearance next to verify margin thresholds.`;
      return { entity: e, toast: `Quote ${q} generated for ${e.accountName}.`, blocked: false };
    }
    case "checkClearance": {
      if (src.workflow.generateQuote !== "done") {
        return blocked("Please generate a Quote first before running Quote Clearance.");
      }
      e.quoteClearance = "Cleared ✓ (Pricing & Tax Verified)";
      e.workflow.checkClearance = "done";
      if (e.approvalRequired) {
        e.workflow.submitApprovals = "active";
        e.approvalStatus = "Ready to Route";
        e.nbsHeadline = `Submit ${e.accountName} Quote for Approvals (${e.approvalReason})`;
        e.nbsRationale = `Why: Quote Clearance passed pricing/tax validation, but ${e.approvalReason} requires sign-off before submitting the Order.`;
        return {
          entity: e,
          toast: `Quote Clearance passed. Approval routing is next for ${e.accountName}.`,
          blocked: false,
        };
      }
      e.workflow.submitApprovals = "done";
      e.approvalStatus = "Auto-Approved ✓";
      e.workflow.submitOrder = "active";
      e.nbsHeadline = `Submit Final Order for ${e.accountName} (${e.dealValue})`;
      e.nbsRationale =
        "Why: Quote Clearance passed and standard terms were auto-approved. You can submit the final Order immediately.";
      return {
        entity: e,
        toast: `Quote Clearance passed & auto-approved for ${e.accountName}.`,
        blocked: false,
      };
    }
    case "submitApprovals": {
      if (src.workflow.checkClearance !== "done") {
        return blocked("Run Quote Clearance first before submitting for approvals.");
      }
      e.approvalStatus = "Approved ✓ (Deal Desk & Finance)";
      e.workflow.submitApprovals = "done";
      e.workflow.submitOrder = "active";
      e.orderStatus = "Ready for Order Submission";
      e.nbsHeadline = `Submit Final Order for ${e.accountName} (${e.dealValue})`;
      e.nbsRationale = `Why: All required approvals (${e.approvalReason}) are now approved. Submit the Order to start fulfillment and provisioning.`;
      return {
        entity: e,
        toast: `Approvals granted for ${e.accountName}. Ready to Submit Order.`,
        blocked: false,
      };
    }
    case "submitOrder": {
      if (src.workflow.submitApprovals !== "done") {
        return blocked("Complete Quote Clearance and required Approvals before submitting the Order.");
      }
      const o = `ORD-${num(99300, 600, rand)}`;
      e.orderId = o;
      e.orderStatus = "Submitted & Provisioning";
      e.stageIndex = 5;
      e.badge = `${e.accountName} • Order Submitted (${o})`;
      e.dealStatus = `Order: ${o} (Fulfillment)`;
      e.workflow.submitOrder = "done";
      e.workflow.seeStatus = "active";
      e.nbsHeadline = `Order ${o} Submitted for ${e.accountName} — Track Provisioning Status`;
      e.nbsRationale = `Why: Order ${o} (${e.dealValue}) has been pushed to Salesforce Order Management & Billing. Monitor live provisioning below.`;
      return {
        entity: e,
        toast: `Order ${o} submitted to Fulfillment for ${e.accountName}!`,
        blocked: false,
        showStatus: true,
      };
    }
    case "seeStatus":
      return {
        entity: src,
        toast:
          src.workflow.submitOrder !== "done"
            ? "Showing pre-submission order status. Submit the Order to activate fulfillment."
            : "",
        blocked: false,
        showStatus: undefined,
      };
  }
}

export const WORKFLOW_ACTIONS: { key: WorkflowKey; label: string; sub: (e: OrderEntity) => string }[] = [
  { key: "generateQuote", label: "Generate Quote", sub: () => "Create CPQ Quote" },
  { key: "checkClearance", label: "Quote Clearance", sub: () => "Pricing & Tax Check" },
  {
    key: "submitApprovals",
    label: "Submit Approvals",
    sub: (e) => (e.approvalRequired ? "Deal Desk / Finance" : "Auto-Approved"),
  },
  { key: "submitOrder", label: "Submit Order", sub: () => "Send to Fulfillment" },
  { key: "seeStatus", label: "See Order Status", sub: () => "Live Provisioning" },
];

const GATED: WorkflowKey[] = ["generateQuote", "checkClearance", "submitApprovals", "submitOrder"];

export function readinessPct(e: OrderEntity): number {
  const done = GATED.filter((k) => e.workflow[k] === "done").length;
  return Math.round((done / GATED.length) * 100);
}

export function activeAction(e: OrderEntity): WorkflowKey {
  return (Object.keys(e.workflow) as WorkflowKey[]).find((k) => e.workflow[k] === "active") ?? "seeStatus";
}

export interface Gate {
  title: string;
  detail: string;
  ok: boolean;
  active: boolean;
}

export function preflightGates(e: OrderEntity, meta: OrderMeta = ORDER_META[e.key]): Gate[] {
  const w = e.workflow;
  return [
    { title: "Commercial & Quote", detail: e.quoteId, ok: w.generateQuote === "done", active: w.generateQuote === "active" },
    { title: "Pricing & Tax Clearance", detail: e.quoteClearance, ok: w.checkClearance === "done", active: w.checkClearance === "active" },
    {
      title: "Deal Desk & Approvals",
      detail: w.submitApprovals === "done" ? e.approvalStatus : meta.approver,
      ok: w.submitApprovals === "done",
      active: w.submitApprovals === "active",
    },
    {
      title: "Billing, PO & Legal",
      detail: `${meta.poStatus} • ${meta.legalStatus}`,
      ok: w.submitOrder === "done" || e.key === "apex" || e.key === "northstar",
      active: w.submitOrder === "active",
    },
  ];
}

export type StageState = "done" | "current" | "todo";

export function pipelineStages(e: OrderEntity, labels: readonly string[]): { label: string; state: StageState }[] {
  return labels.map((label, i) => {
    const done = i < e.stageIndex || (i === 5 && e.workflow.seeStatus === "active");
    const current = i === e.stageIndex && !done;
    return { label, state: done ? "done" : current ? "current" : "todo" };
  });
}
