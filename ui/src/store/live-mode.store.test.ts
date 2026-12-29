import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// isDemoMode is read once at import, so load the store fresh with live mode on.
async function liveStore() {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
  return (await import("./useWorkspaceStore")).useWorkspaceStore;
}

describe("live mode starts empty and stays real", () => {
  beforeEach(() => vi.unstubAllEnvs());
  afterEach(() => vi.unstubAllEnvs());

  it("has no fixture prompt, chips, recommendation or playbook on load", async () => {
    const s = (await liveStore()).getState();
    expect(s.prompt).toBe("");
    expect(s.chips).toEqual([]);
    expect(s.liveNbs).toBeNull();
    expect(s.activePlaybookId).toBeNull();
    expect(s.playbookLabel).toBe("Live CRM");
  });

  it("a playbook only fills the prompt; it never applies canned AI results", async () => {
    const store = await liveStore();
    const before = JSON.stringify(store.getState().entities);
    store.getState().runPlaybook("sales", 1);
    const s = store.getState();
    expect(s.prompt).toMatch(/^Run the ".+" playbook on my live Salesforce data/);
    expect(s.liveNbs).toBeNull();
    expect(JSON.stringify(s.entities)).toBe(before);
    expect(s.toast).toMatch(/Run AI Agent/);
  });

  it("streams the recommendation into liveNbs, not the fixture entities", async () => {
    const store = await liveStore();
    store.getState().setPrompt("Analyze my pipeline");
    store.getState().beginReasoning();
    expect(store.getState().liveNbs).toBeNull();
    store.getState().applyFrame({ type: "partial", object: { nbsHeadline: "Call Acme" } });
    store.getState().applyFrame({ type: "done", object: { nbsHeadline: "Call Acme", nbsRationale: "r" } as never });
    const s = store.getState();
    expect(s.liveNbs).toMatchObject({ nbsHeadline: "Call Acme", nbsRationale: "r" });
    expect(s.reasoning).toBe(false);
  });

  it("analyzeRecord pins the real record and loads a prompt about it", async () => {
    const store = await liveStore();
    store.getState().analyzeRecord({ id: "00QgK00001TOM001AA", type: "Lead", name: "Tom Vance", detail: "IT Director" });
    const s = store.getState();
    expect(s.pinnedRecordIds).toEqual(["00QgK00001TOM001AA"]);
    expect(s.prompt).toContain('Lead "Tom Vance"');
    expect(s.leftView).toBe("home");
  });

  it("single-record clicks add pins; whole-set actions replace them", async () => {
    const store = await liveStore();
    store.getState().analyzeRecord({ id: "00QgK00001TOM001AA", type: "Lead", name: "Tom Vance", detail: "IT" });
    store.getState().analyzeRecord({ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "75000" });
    expect(store.getState().pinnedRecordIds).toEqual(["00QgK00001TOM001AA", "006gK00001ACME01AA"]);
    expect(store.getState().chips).toEqual(["Lead: Tom Vance", "Opportunity: Acme"]);
    expect(store.getState().prompt).toContain("Tom Vance, Acme");
    store.getState().runLiveAction({ title: "T", prompt: "p", pinCount: 1, records: [{ id: "0Q0gK00001QUOTE1AA", type: "Quote", name: "Q1", detail: "" }] });
    expect(store.getState().pinnedRecordIds).toEqual(["0Q0gK00001QUOTE1AA"]);
    expect(store.getState().chips).toEqual(["Quote: Q1"]);
    store.getState().runPlaybook("sales", 1);
    expect(store.getState().pinnedRecordIds).toEqual([]);
    expect(store.getState().chips).toEqual([]);
  });
  it("removing a record chip also unpins the record", async () => {
    const store = await liveStore();
    store.getState().pinRecord({ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme" });
    store.getState().pinRecord({ id: "00QgK00001TOM001AA", type: "Lead", name: "Tom" });
    store.getState().removeChip("Lead: Tom");
    expect(store.getState().pinnedRecordIds).toEqual(["006gK00001ACME01AA"]);
    expect(store.getState().chips).toEqual(["Opportunity: Acme"]);
  });

  it("removing one of several pins edits the prompt; removing the last empties it and the answer", async () => {
    const store = await liveStore();
    store.getState().runLiveAction({
      title: "T", prompt: "Focus on: Acme, Tom Vance. Recommend.", pinCount: 2,
      records: [{ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "" }, { id: "00QgK00001TOM001AA", type: "Lead", name: "Tom Vance", detail: "" }],
    });
    store.setState({ liveNbs: { nbsHeadline: "h" } as never });
    store.getState().removeChip("Lead: Tom Vance");
    expect(store.getState().prompt).toBe("Focus on: Acme. Recommend.");
    store.getState().removeChip("Opportunity: Acme");
    expect(store.getState().prompt).toBe("");
    expect(store.getState().liveNbs).toBeNull();
  });
  it("clearPins empties pins, chips, prompt and answer", async () => {
    const store = await liveStore();
    store.getState().analyzeRecord({ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "1" });
    store.getState().clearPins();
    const s = store.getState();
    expect([s.chips, s.pinnedRecordIds, s.prompt, s.liveNbs]).toEqual([[], [], "", null]);
  });

  it("the data panel shows the last chart point clicked and can be closed", async () => {
    const store = await liveStore();
    const rec = (id: string) => ({ id, type: "Opportunity", name: id, detail: "1 • Prospecting" });
    store.getState().openDrill("stage:Prospecting", "Prospecting · 2 deals", [rec("a"), rec("b")], "Pipeline View › Deals by stage (funnel)");
    store.getState().openDrill("acct:Acme", "Acme · 1 deal at risk", [rec("c")], "Accounts To Watch Out For › treemap");
    expect(store.getState().drill).toMatchObject({ key: "acct:Acme", source: "Accounts To Watch Out For › treemap", records: [{ id: "c" }] });
    store.getState().closeDrill();
    expect(store.getState().drill).toBeNull();
  });

  it("a chart click pins its records and loads a prompt, replacing earlier pins", async () => {
    const store = await liveStore();
    const rec = (id: string, name: string) => ({ id, type: "Opportunity", name, detail: "x" });
    store.getState().openDrill("stage:A", "Alpha · 2 deals", [rec("a", "Deal A"), rec("b", "Deal B")], "Pipeline View › funnel");
    expect(store.getState().chips).toEqual(["Opportunity: Deal A", "Opportunity: Deal B"]);
    expect(store.getState().prompt).toContain("Deal A, Deal B");
    store.getState().openDrill("deal:c", "Deal C", [rec("c", "Deal C")], "Plan Your Day › pie");
    expect(store.getState().chips).toEqual(["Opportunity: Deal C"]);
    expect(store.getState().prompt).toContain("Deal C");
  });

  it("the data panel can be docked and undocked, and starts undocked", async () => {
    const store = await liveStore();
    expect(store.getState().drillDocked).toBe(false);
    store.getState().toggleDrillDock();
    expect(store.getState().drillDocked).toBe(true);
    store.getState().toggleDrillDock();
    expect(store.getState().drillDocked).toBe(false);
  });

  it("opening the data panel keeps every left panel open and moves focus to it", async () => {
    const store = await liveStore();
    expect(store.getState().leftPanels).toEqual({ plan: true, prompt: true, nbs: true, order: true }); // Plan Your Day starts open
    store.getState().openDrill("stage:A", "A", [], "test");
    expect(store.getState().leftPanels).toEqual({ plan: true, prompt: true, nbs: true, order: true }); // nothing collapses
    expect(store.getState().activePanel).toBe("drill"); // focus moves to the data panel
    store.getState().closeDrill();
    expect(store.getState().leftPanels).toEqual({ plan: true, prompt: true, nbs: true, order: true });
    expect(store.getState().drill).toBeNull();
  });
  it("closing without restore keeps the panels as the user left them", async () => {
    const store = await liveStore();
    store.getState().openDrill("stage:A", "A", [], "test");
    store.getState().closeDrill(false);
    store.getState().togglePanel("nbs");
    expect(store.getState().leftPanels).toEqual({ plan: true, prompt: true, nbs: false, order: true });
  });

  it("tracks the active panel: the one last toggled or clicked, one at a time", async () => {
    const store = await liveStore();
    expect(store.getState().activePanel).toBeNull();
    store.getState().togglePanel("nbs");
    expect(store.getState().activePanel).toBe("nbs");
    store.getState().setActivePanel("drill");
    expect(store.getState().activePanel).toBe("drill");
    // A click in the right panel replaces the left highlight; a later left click replaces it back.
    store.getState().setActivePanel("right:pipeline");
    expect(store.getState().activePanel).toBe("right:pipeline");
    store.getState().togglePanel("prompt");
    expect(store.getState().activePanel).toBe("prompt");
  });

  it("writes the user's clicks, affected panels and AI result to the activity log", async () => {
    const store = await liveStore();
    const { useActivityLog } = await import("@/lib/activity"); // after liveStore, which resets the module registry
    useActivityLog.getState().clear();
    store.getState().analyzeRecord({ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "75000" });
    store.getState().beginReasoning();
    store.getState().applyFrame({ type: "context", records: [{ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "" }] });
    store.getState().applyFrame({ type: "done", object: { nbsHeadline: "Call Acme", nbsRationale: "Why: closing soon", confidence: "90%", priority: "High", impact: "$75K" } as never });
    const text = useActivityLog.getState().lines.map((l) => l.text).join("\n");
    expect(text).toContain('You added Opportunity "Acme"');
    expect(text).toContain("updated: Next Best Step, Order Management, Related Records");
    expect(text).toContain("Run AI Agent: sending your prompt with 1 pinned record");
    expect(text).toContain("context received: 1 live CRM record");
    expect(text).toContain("Next Best Step: Call Acme");
    expect(text).toContain("why: closing soon");
    expect(text).toContain("confidence 90%, priority High, est. impact $75K");
  });

  it("Home resets everything to the fresh-load state", async () => {
    const store = await liveStore();
    const { useActivityLog } = await import("@/lib/activity");
    store.getState().analyzeRecord({ id: "006gK00001ACME01AA", type: "Opportunity", name: "Acme", detail: "1" });
    store.getState().openDrill("stage:A", "A", [], "test");
    store.getState().toggleDrillDock();
    store.getState().togglePanel("plan");
    store.getState().openView("briefing");
    store.getState().toggleTask(1);
    expect(useActivityLog.getState().lines.length).toBeGreaterThan(0);
    store.getState().selectRailTab("home");
    const s = store.getState();
    expect([s.prompt, s.chips, s.pinnedRecordIds, s.drill, s.drillDocked, s.leftView, s.completedTasks, s.activePanel, s.liveNbs]).toEqual(["", [], [], null, false, "home", [], null, null]);
    expect(s.leftPanels).toEqual({ plan: true, prompt: true, nbs: true, order: true });
    expect(useActivityLog.getState().lines).toEqual([]);
  });
});
