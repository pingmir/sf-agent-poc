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
