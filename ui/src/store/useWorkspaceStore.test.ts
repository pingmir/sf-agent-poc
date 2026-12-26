import { beforeEach, describe, expect, it } from "vitest";
import { useWorkspaceStore } from "./useWorkspaceStore";

const initial = useWorkspaceStore.getState();
beforeEach(() => useWorkspaceStore.setState(initial, true));
const s = () => useWorkspaceStore.getState();

describe("workspace store", () => {
  it("collapses on the active rail tab and re-expands on another", () => {
    expect(s().railTab).toBe("plan");
    s().selectRailTab("plan");
    expect(s().drawerCollapsed).toBe(true);
    s().selectRailTab("salesforce");
    expect(s().drawerCollapsed).toBe(false);
    expect(s().railTab).toBe("salesforce");
  });

  it("Home restores the left workspace without touching the drawer", () => {
    s().openView("briefing");
    s().selectRailTab("home");
    expect(s().leftView).toBe("home");
    expect(s().drawerCollapsed).toBe(false);
  });

  it("running a playbook syncs prompt, chips and order management", () => {
    s().runPlaybook("order", 105);
    expect(s().activeOrderPlaybookId).toBe(105);
    expect(s().activePlaybookId).toBeNull();
    expect(s().activeEntityKey).toBe("apex");
    expect(s().entities.apex.customOmSummary).toBeTruthy();
  });

  it("rejects a bad attachment and keeps a good one", () => {
    expect(s().attachFile({ name: "x.exe", size: 5, type: "" })).toMatch(/not supported/);
    expect(s().attachedFiles).toHaveLength(0);
    expect(s().attachFile({ name: "ok.pdf", size: 5, type: "application/pdf" })).toBeNull();
    expect(s().attachedFiles).toHaveLength(1);
  });

  it("created records feed the lookup options", () => {
    expect(s().createSfRecord("Account", { Name: "Globex", Tier: "Enterprise", ParentId: "" })).toBeNull();
    expect(s().createdRecords).toHaveLength(1);
    expect(s().lookupExtras.Account).toHaveLength(1);
    expect(s().createSfRecord("Contact", { FirstName: "", LastName: "", Email: "", AccountId: "" })).toMatch(/required/);
  });

  it("blocked order actions leave the entity untouched", () => {
    s().selectEntity("acme");
    const before = s().entities.acme;
    s().executeOrder("submitOrder");
    expect(s().entities.acme).toBe(before);
  });
});

describe("live reasoning frames", () => {
  it("merges partial then final text fields into the active entity without touching gates", () => {
    const before = s().entities.acme;
    s().applyFrame({ type: "partial", object: { nbsHeadline: "Draft…" } });
    expect(s().entities.acme.nbsHeadline).toBe("Draft…");
    expect(s().reasoning).toBe(true);
    s().applyFrame({ type: "done", object: { nbsHeadline: "Final", omSummary: "Quote next.", confidence: "90%" } as never });
    expect(s().entities.acme.nbsHeadline).toBe("Final");
    expect(s().entities.acme.customOmSummary).toBe("Quote next.");
    expect(s().entities.acme.workflow).toEqual(before.workflow);
    expect(s().reasoning).toBe(false);
  });
  it("shows server errors as a toast and stops the spinner", () => {
    useWorkspaceStore.setState({ reasoning: true });
    s().applyFrame({ type: "error", code: "STREAM_FAILED", message: "The AI response failed." });
    expect(s().reasoning).toBe(false);
    expect(s().toast).toBe("The AI response failed.");
  });
  it("refuses to start with an empty prompt", () => {
    s().setPrompt("   ");
    expect(() => s().beginReasoning()).toThrow();
    expect(s().reasoning).toBe(false);
  });
  it("tracks only valid Salesforce Ids for grounding", () => {
    s().pinRecord({ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme" });
    s().pinRecord({ id: "Opportunity: Demo", type: "Opportunity", name: "Demo" });
    expect(s().pinnedRecordIds).toEqual(["006gK00001ACME01AA"]);
    expect(s().chips).toContain("Opportunity: Demo");
  });
});
