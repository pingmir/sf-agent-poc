import { describe, expect, it } from "vitest";
import { ORDER_ENTITIES } from "./mock-data";
import { activeAction, applyOrderAction, preflightGates, readinessPct } from "./order-flow";
import type { OrderEntity } from "./types";

const fresh = (k: keyof typeof ORDER_ENTITIES): OrderEntity => structuredClone(ORDER_ENTITIES[k]);
const fixed = () => 0;

describe("order flow", () => {
  it("blocks clearance before a quote exists, without changing state", () => {
    const e = fresh("acme");
    const r = applyOrderAction(e, "checkClearance", fixed);
    expect(r.blocked).toBe(true);
    expect(r.entity).toBe(e);
  });

  it("walks acme from quote to order, routing approval because of the discount cap", () => {
    let e = fresh("acme");
    e = applyOrderAction(e, "generateQuote", fixed).entity;
    expect(e.workflow.checkClearance).toBe("active");
    e = applyOrderAction(e, "checkClearance", fixed).entity;
    expect(e.workflow.submitApprovals).toBe("active");
    expect(applyOrderAction(e, "submitOrder", fixed).blocked).toBe(true);
    e = applyOrderAction(e, "submitApprovals", fixed).entity;
    const done = applyOrderAction(e, "submitOrder", fixed);
    expect(done.entity.workflow.seeStatus).toBe("active");
    expect(done.entity.stageIndex).toBe(5);
    expect(done.showStatus).toBe(true);
    expect(done.entity.orderId).toBe("ORD-99300");
  });

  it("auto-approves standard terms after clearance", () => {
    let e = fresh("apex");
    e = applyOrderAction({ ...e, workflow: { ...e.workflow, checkClearance: "active", submitApprovals: "pending", submitOrder: "pending" } }, "checkClearance", fixed).entity;
    expect(e.workflow.submitApprovals).toBe("done");
    expect(e.workflow.submitOrder).toBe("active");
  });

  it("does not mutate the source entity", () => {
    const e = fresh("acme");
    const snapshot = structuredClone(e);
    applyOrderAction(e, "generateQuote", fixed);
    expect(e).toEqual(snapshot);
  });

  it("computes readiness and the active action", () => {
    expect(readinessPct(fresh("acme"))).toBe(0);
    expect(readinessPct(fresh("apex"))).toBe(75);
    expect(readinessPct(fresh("northstar"))).toBe(100);
    expect(activeAction(fresh("vanguard"))).toBe("checkClearance");
  });

  it("derives four gates", () => {
    const gates = preflightGates(fresh("northstar"));
    expect(gates).toHaveLength(4);
    expect(gates.every((g) => g.ok)).toBe(true);
  });
});
