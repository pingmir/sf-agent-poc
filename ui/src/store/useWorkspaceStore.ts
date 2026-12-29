"use client";

import { create } from "zustand";
import { isDemoMode } from "@/lib/config";
import { describeTouched, logActivity, useActivityLog } from "@/lib/activity";
import { analyzePrompt, removeNameFromPrompt } from "@/lib/live-data";
import { createRecord } from "@/lib/create-record";
import { validateAttachment, type FileLike } from "@/lib/file-validator";
import { CRM_LOOKUP_DATA, ORDER_ENTITIES, ORDER_PLAYBOOKS, PLAYBOOKS, SF_OBJECT_STORE } from "@/lib/mock-data";
import { panelsTouchedBy, type Panel } from "@/lib/focus";
import { applyOrderAction } from "@/lib/order-flow";
import { isSfId } from "@/lib/salesforce/guards";
import type { ContextRecord, NextBestStep, ReasonFrame } from "@/lib/schemas";
import type {
  AttachedFile,
  CreatedRecord,
  CrmLookupItem,
  EntityKey,
  LeftView,
  OrderEntity,
  OrderViewMode,
  Playbook,
  RailTab,
  StoreOption,
  WorkflowKey,
} from "@/lib/types";

const cloneEntities = (): Record<EntityKey, OrderEntity> =>
  Object.fromEntries(
    Object.entries(ORDER_ENTITIES).map(([k, v]) => [k, { ...v, workflow: { ...v.workflow } }]),
  ) as Record<EntityKey, OrderEntity>;

const DEFAULT_CHIPS = PLAYBOOKS[0].chips;

interface WorkspaceState {
  // layout
  railTab: Exclude<RailTab, "home">;
  leftView: LeftView;
  drawerCollapsed: boolean;
  drawerDocked: boolean;
  // prompt
  prompt: string;
  chips: string[];
  includeSfData: boolean;
  attachedFiles: AttachedFile[];
  attachModalOpen: boolean;
  activePlaybookId: number | null;
  activeOrderPlaybookId: number | null;
  playbookLabel: string;
  nbsSource: string | null;
  pinnedRecordIds: string[];
  /** chip text -> record Id, so removing a chip also unpins its record. */
  pinnedChips: Record<string, string>;
  /** The reusable data panel at the bottom: whichever chart point was clicked last. */
  drill: { key: string; title: string; records: ContextRecord[]; source: string } | null;
  /** Docked: the data panel stays open when the user clicks elsewhere. */
  drillDocked: boolean;
  /** Left column panels: true = expanded. Plan Your Day starts collapsed. */
  leftPanels: LeftPanels;
  /** Panel states before the data panel opened, restored when it closes. */
  panelSnapshot: LeftPanels | null;
  /** The panel the user last clicked or focused (gets the coral outline). */
  activePanel: ActivePanel | null;
  reasoning: boolean;
  /** True once the current AI run has streamed its first field (until then the card shows a skeleton). */
  nbsFresh: boolean;
  /** Live mode: the streamed recommendation (null until Run AI Agent). Demo Mode uses `entities`. */
  liveNbs: Partial<NextBestStep> | null;
  /** Panels changed by the last click; the rest are tagged as not updated. */
  touched: Panel[];
  // order management
  entities: Record<EntityKey, OrderEntity>;
  activeEntityKey: EntityKey;
  orderViewMode: OrderViewMode;
  showOrderStatus: boolean;
  // plan your day
  completedTasks: number[];
  // salesforce drawer
  createdRecords: CreatedRecord[];
  lookupExtras: Record<string, StoreOption[]>;
  lastCreated: CreatedRecord | null;
  // feedback
  toast: string | null;

  selectRailTab: (tab: RailTab) => void;
  /** Back to the state of a fresh page load (Home button). */
  resetWorkspace: () => void;
  toggleCollapse: () => void;
  toggleDock: () => void;
  navigateHome: () => void;
  openView: (view: Exclude<LeftView, "home">) => void;
  setPrompt: (v: string) => void;
  setIncludeSfData: (v: boolean) => void;
  removeChip: (chip: string) => void;
  /** Removes every pin and chip, empties the prompt and drops the answer built from them. */
  clearPins: () => void;
  /** `source` says which chart and click opened it; the data panel shows it under the title. */
  openDrill: (key: string, title: string, records: ContextRecord[], source: string) => void;
  /** `restore` false keeps the panels as they are (the user is toggling one right now). */
  closeDrill: (restore?: boolean) => void;
  togglePanel: (id: PanelId) => void;
  setActivePanel: (id: ActivePanel | null) => void;
  toggleDrillDock: () => void;
  openAttachModal: () => void;
  closeAttachModal: () => void;
  pinLookup: (item: CrmLookupItem) => void;
  attachFile: (file: FileLike) => string | null;
  removeFile: (name: string) => void;
  runPlaybook: (kind: "sales" | "order", id: number) => void;
  beginReasoning: () => void;
  applyFrame: (f: ReasonFrame) => void;
  pinRecord: (r: { id: string; type: string; name: string }) => void;
  /** Live mode: pin a real record and load a prompt about it (Leads and Briefing pages). */
  analyzeRecord: (r: { id: string; type: string; name: string; detail: string }) => void;
  /** Live mode: pin the top records of a rule-based action and load its prompt. */
  runLiveAction: (a: { title: string; records: { id: string; type: string; name: string; detail: string }[]; prompt: string; pinCount?: number }) => void;
  selectEntity: (key: EntityKey, announce?: boolean) => void;
  loadDealIntoPrompt: (key: EntityKey, prompt?: string) => void;
  setOrderViewMode: (m: OrderViewMode) => void;
  executeOrder: (action: WorkflowKey) => void;
  hideOrderStatus: () => void;
  toggleTask: (index: number) => void;
  createSfRecord: (objectType: string, values: Record<string, string>) => string | null;
  /** Live mode: a record Salesforce confirmed. Feeds Related Records and the lookup dropdowns. */
  recordCreated: (rec: CreatedRecord) => void;
  dismissCreated: () => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

// Run bookkeeping for the activity console (which run is streaming, and whether "answering" was already logged).
let runStartedAt = 0;
let answeringLogged = false;

export type PanelId = "plan" | "prompt" | "nbs" | "order";
export type LeftPanels = Record<PanelId, boolean>;
export type ActivePanel = PanelId | "drill" | `right:${string}`;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  railTab: "plan",
  leftView: "home",
  drawerCollapsed: false,
  drawerDocked: true,
  prompt: isDemoMode ? PLAYBOOKS[0].prompt : "",
  chips: isDemoMode ? [...DEFAULT_CHIPS] : [],
  includeSfData: true,
  attachedFiles: [],
  attachModalOpen: false,
  activePlaybookId: isDemoMode ? PLAYBOOKS[0].id : null,
  activeOrderPlaybookId: null,
  playbookLabel: isDemoMode ? PLAYBOOKS[0].playbookLabel : "Live CRM",
  nbsSource: null,
  pinnedRecordIds: [],
  pinnedChips: {},
  drill: null,
  drillDocked: false,
  leftPanels: { plan: true, prompt: true, nbs: true, order: true },
  panelSnapshot: null,
  activePanel: null,
  reasoning: false,
  nbsFresh: true,
  liveNbs: null,
  touched: [],
  entities: cloneEntities(),
  activeEntityKey: "acme",
  orderViewMode: "command",
  showOrderStatus: false,
  completedTasks: [],
  createdRecords: [],
  lookupExtras: {},
  lastCreated: null,
  toast: null,

  resetWorkspace: () => {
    useActivityLog.getState().clear();
    set({
      railTab: "plan",
      leftView: "home",
      drawerCollapsed: false,
      drawerDocked: true,
      prompt: isDemoMode ? PLAYBOOKS[0].prompt : "",
      chips: isDemoMode ? [...DEFAULT_CHIPS] : [],
      includeSfData: true,
      attachedFiles: [],
      attachModalOpen: false,
      activePlaybookId: isDemoMode ? PLAYBOOKS[0].id : null,
      activeOrderPlaybookId: null,
      playbookLabel: isDemoMode ? PLAYBOOKS[0].playbookLabel : "Live CRM",
      nbsSource: null,
      pinnedRecordIds: [],
      pinnedChips: {},
      drill: null,
      drillDocked: false,
      leftPanels: { plan: true, prompt: true, nbs: true, order: true },
      panelSnapshot: null,
      activePanel: null,
      reasoning: false,
      nbsFresh: true,
      liveNbs: null,
      touched: [],
      entities: cloneEntities(),
      activeEntityKey: "acme",
      orderViewMode: "command",
      showOrderStatus: false,
      completedTasks: [],
      toast: null,
    });
  },
  selectRailTab: (tab) => {
    if (tab === "home") {
      get().resetWorkspace();
      return;
    }
    const s = get();
    if (s.drawerCollapsed) set({ drawerCollapsed: false, railTab: tab });
    else if (s.railTab === tab) set({ drawerCollapsed: true });
    else set({ railTab: tab });
  },
  toggleCollapse: () => set((s) => ({ drawerCollapsed: !s.drawerCollapsed })),
  toggleDock: () => {
    const docked = !get().drawerDocked;
    set({
      drawerDocked: docked,
      toast: docked ? "Right panel docked side-by-side." : "Right panel undocked as floating overlay.",
    });
  },
  navigateHome: () => set({ leftView: "home" }),
  openView: (view) => set({ leftView: view }),
  setPrompt: (prompt) => set({ prompt }),
  setIncludeSfData: (includeSfData) => set({ includeSfData }),
  removeChip: (chip) => {
    logActivity("click", `You removed the pin "${chip}"`, get().pinnedChips[chip] ? "its text was taken out of the prompt; the earlier answer was cleared" : "");
    set((s) => {
      const id = s.pinnedChips[chip];
      const rest = Object.fromEntries(Object.entries(s.pinnedChips).filter(([c]) => c !== chip));
      const base = { chips: s.chips.filter((c) => c !== chip), pinnedChips: rest, pinnedRecordIds: id ? s.pinnedRecordIds.filter((x) => x !== id) : s.pinnedRecordIds };
      if (!id) return base; // not a record pin
      // A record pin: take its name out of the prompt; with no pins left, the prompt and its answer go too.
      if (Object.keys(rest).length === 0) return { ...base, prompt: "", liveNbs: null, touched: panelsTouchedBy("pin-record") };
      return { ...base, prompt: removeNameFromPrompt(s.prompt, chip.replace(/^[^:]+: /, "")), liveNbs: null, touched: panelsTouchedBy("pin-record") };
    });
  },
  openDrill: (key, title, records, source) => {
    logActivity("click", `You clicked ${title} in ${source}`, get().panelSnapshot ? "" : `data panel opened with ${records.length} record${records.length === 1 ? "" : "s"}; Plan Your Day, Next Best Step and Order Management collapsed`);
    // Every chart click that can feed the LLM also loads its records as pins and a matching prompt, replacing earlier ones.
    if (records.length > 0) {
      set({ chips: [], pinnedRecordIds: [], pinnedChips: {} });
      for (const r of records.slice(0, 5)) get().pinRecord(r);
      const names = records.slice(0, 5).map((r) => r.name).join(", ");
      set({
        prompt: records.length === 1 ? analyzePrompt(records[0]) : `${title}: ${records.length} records in my live Salesforce data. Focus on: ${names}. Recommend the next best step for each.`,
        leftView: "home",
        liveNbs: null,
        touched: panelsTouchedBy("run-playbook"),
      });
    }
    set((s) => ({
      drill: { key, title, records, source },
      // Make room: collapse everything but the prompt. Remember the first state only, so swapping points keeps it.
      panelSnapshot: s.panelSnapshot ?? s.leftPanels,
      leftPanels: { ...s.leftPanels, plan: false, nbs: false, order: false },
    }));
  },
  closeDrill: (restore = true) => {
    if (get().drill) logActivity("panel", restore ? "data panel closed; the left panels were restored" : "data panel closed");
    set((s) => ({ drill: null, panelSnapshot: null, leftPanels: restore && s.panelSnapshot ? s.panelSnapshot : s.leftPanels }));
  },
  togglePanel: (id) => set((s) => ({ leftPanels: { ...s.leftPanels, [id]: !s.leftPanels[id] }, activePanel: id })),
  setActivePanel: (id) => set({ activePanel: id }),
  toggleDrillDock: () => set((s) => ({ drillDocked: !s.drillDocked })),
  clearPins: () => {
    logActivity("click", "You cleared all pins", "the prompt and the Next Best Step answer were cleared");
    set({ chips: [], pinnedChips: {}, pinnedRecordIds: [], prompt: "", liveNbs: null, touched: panelsTouchedBy("pin-record"), toast: "Cleared all pins and the prompt." });
  },
  openAttachModal: () => set({ attachModalOpen: true }),
  closeAttachModal: () => set({ attachModalOpen: false }),

  pinLookup: (item) => {
    set((s) => ({ chips: s.chips.includes(item.chip) ? s.chips : [...s.chips, item.chip], attachModalOpen: false }));
    if (item.entityKey) {
      get().selectEntity(item.entityKey, false);
      get().showToast(`Pinned ${item.chip} — Order Management and Related Records synced.`);
    } else {
      get().showToast(`Pinned ${item.chip}.`);
    }
  },

  attachFile: (file) => {
    const check = validateAttachment(file);
    if (!check.ok) return check.error;
    set((s) => ({
      attachedFiles: s.attachedFiles.some((f) => f.name === file.name)
        ? s.attachedFiles
        : [...s.attachedFiles, { name: file.name, size: file.size }],
    }));
    get().showToast(`Attached ${file.name}.`);
    return null;
  },
  removeFile: (name) => set((s) => ({ attachedFiles: s.attachedFiles.filter((f) => f.name !== name) })),

  runPlaybook: (kind, id) => {
    if (!isDemoMode) {
      // Live: a playbook only fills the prompt. The answer comes from Run AI Agent on real data.
      const lp = (kind === "sales" ? PLAYBOOKS : ORDER_PLAYBOOKS).find((p) => p.id === id);
      if (!lp) return;
      logActivity("click", `You clicked playbook "${lp.title}"`, "prompt loaded, no records pinned", describeTouched(panelsTouchedBy("run-playbook")));
      set({
        activePlaybookId: kind === "sales" ? id : null,
        activeOrderPlaybookId: kind === "order" ? id : null,
        prompt: `Run the "${lp.title}" playbook on my live Salesforce data. ${lp.desc}`,
        chips: [],
        pinnedRecordIds: [],
        pinnedChips: {},
        playbookLabel: lp.playbookLabel,
        leftView: "home",
        liveNbs: null,
        touched: panelsTouchedBy("run-playbook"),
        toast: `Loaded "${lp.title}" into the prompt. Click Run AI Agent.`,
      });
      return;
    }
    const list = kind === "sales" ? PLAYBOOKS : ORDER_PLAYBOOKS;
    const pb: Playbook | undefined = list.find((p) => p.id === id);
    if (!pb) return;
    const entity = get().entities[pb.targetEntityKey];
    const r = pb.reasoned;
    const next: OrderEntity = {
      ...entity,
      workflow: { ...entity.workflow },
      nbsHeadline: r.nbsHeadline,
      nbsRationale: r.nbsRationale,
      emailDesc: r.emailDesc,
      callDesc: r.callDesc,
      taskDesc: r.taskDesc,
      confidence: r.confidence,
      impact: r.impact,
      priority: r.priority,
      customOmSummary: r.omSummary,
    };
    set((s) => ({
      activePlaybookId: kind === "sales" ? id : null,
      activeOrderPlaybookId: kind === "order" ? id : null,
      prompt: pb.prompt,
      chips: [...pb.chips],
      playbookLabel: pb.playbookLabel,
      leftView: "home",
      entities: { ...s.entities, [entity.key]: next },
      activeEntityKey: entity.key,
      showOrderStatus: next.workflow.submitOrder === "done",
      pinnedRecordIds: [],
      touched: panelsTouchedBy("run-playbook"),
      nbsSource: `${kind === "sales" ? "Sales Action" : "Order Action"}: ${pb.playbookLabel} • ${entity.accountName}`,
      toast: `Ran "${pb.title}" — updated Next Best Step & Order Management.`,
    }));
  },

  beginReasoning: () => {
    if (!get().prompt.trim()) {
      set({ toast: "Enter a prompt before running the AI agent." });
      throw new Error("Enter a prompt before running the AI agent.");
    }
    runStartedAt = Date.now();
    answeringLogged = false;
    const n = get().pinnedRecordIds.length;
    logActivity("ai", `Run AI Agent: sending your prompt with ${n} pinned record${n === 1 ? "" : "s"} to Gemini${get().includeSfData ? " plus related Salesforce data (field-minimised)" : " (Salesforce data off)"}`);
    set({ liveNbs: null, reasoning: true, nbsFresh: false, nbsSource: null, touched: panelsTouchedBy("run-agent") });
  },

  applyFrame: (f) => {
    const s = get();
    if (f.type === "context") {
      logActivity("ai", `context received: ${f.records.length} live CRM record${f.records.length === 1 ? "" : "s"}`);
      set({ nbsSource: f.records.length ? `Grounded in ${f.records.length} live CRM record${f.records.length === 1 ? "" : "s"}` : s.nbsSource });
      return;
    }
    if (f.type === "error") {
      logActivity("error", `AI failed: ${f.message}`);
      set({ reasoning: false, nbsFresh: true, toast: f.message });
      return;
    }
    // partial or done: merge the validated text fields into the active entity (state and gates stay in code).
    const o = f.object;
    if (f.type === "partial" && !answeringLogged) {
      answeringLogged = true;
      logActivity("ai", "AI is answering…");
    }
    if (f.type === "done") {
      const secs = runStartedAt ? ` in ${((Date.now() - runStartedAt) / 1000).toFixed(1)} s` : "";
      const offered = [o.emailDesc && "Draft Email", o.callDesc && "Schedule Call", o.taskDesc && "Assign Task"].filter(Boolean).join(", ");
      logActivity("ai", `AI done${secs}`);
      if (o.nbsHeadline) logActivity("suggest", `Next Best Step: ${o.nbsHeadline}`);
      if (o.nbsRationale) logActivity("suggest", `why: ${o.nbsRationale.replace(/^Why:\s*/i, "")}`);
      if (o.confidence || o.priority || o.impact) logActivity("suggest", `confidence ${o.confidence ?? "n/a"}, priority ${o.priority ?? "n/a"}, est. impact ${o.impact ?? "n/a"}`);
      if (offered) logActivity("suggest", `actions offered: ${offered}`);
      logActivity("panel", describeTouched(panelsTouchedBy("run-agent")));
    }
    if (!isDemoMode) {
      set((st) => ({
        liveNbs: { ...(st.liveNbs ?? {}), ...o },
        nbsFresh: true,
        reasoning: f.type === "partial",
        nbsSource: f.type === "done" ? (st.nbsSource ?? "AI agent • live CRM") : st.nbsSource,
      }));
      return;
    }
    const e0 = s.entities[s.activeEntityKey];
    // First field of a new run: drop the previous answer so old and new text never mix.
    const e: OrderEntity = s.nbsFresh
      ? e0
      : { ...e0, nbsHeadline: "", nbsRationale: "", emailDesc: "", callDesc: "", taskDesc: "", confidence: "…", impact: "…", priority: "…", customOmSummary: null };
    const next: OrderEntity = {
      ...e,
      workflow: { ...e.workflow },
      nbsHeadline: o.nbsHeadline ?? e.nbsHeadline,
      nbsRationale: o.nbsRationale ?? e.nbsRationale,
      emailDesc: o.emailDesc ?? e.emailDesc,
      callDesc: o.callDesc ?? e.callDesc,
      taskDesc: o.taskDesc ?? e.taskDesc,
      confidence: o.confidence ?? e.confidence,
      impact: o.impact ?? e.impact,
      priority: o.priority ?? e.priority,
      customOmSummary: o.omSummary ?? e.customOmSummary,
    };
    set({
      entities: { ...s.entities, [e.key]: next },
      nbsFresh: true,
      reasoning: f.type === "partial",
      nbsSource: f.type === "done" ? (s.nbsSource ?? `AI agent • ${e.accountName}`) : s.nbsSource,
    });
  },

  pinRecord: (r) => {
    const chip = `${r.type}: ${r.name}`;
    logActivity("panel", `pinned ${chip}`);
    set((s) => ({
      chips: s.chips.includes(chip) ? s.chips : [...s.chips, chip],
      pinnedRecordIds: isSfId(r.id) && !s.pinnedRecordIds.includes(r.id) ? [...s.pinnedRecordIds, r.id].slice(-10) : s.pinnedRecordIds,
      pinnedChips: isSfId(r.id) ? { ...s.pinnedChips, [chip]: r.id } : s.pinnedChips,
      attachModalOpen: false,
      touched: panelsTouchedBy("pin-record"),
      toast: `Pinned ${chip}.`,
    }));
  },

  analyzeRecord: (r) => {
    logActivity("click", `You chose to analyze ${r.type} "${r.name}"`, "earlier pins were replaced; prompt loaded", describeTouched(panelsTouchedBy("select-deal")));
    set({ chips: [], pinnedRecordIds: [], pinnedChips: {} }); // each action starts fresh
    get().pinRecord(r);
    set({ prompt: analyzePrompt(r), leftView: "home", liveNbs: null, touched: panelsTouchedBy("select-deal") });
  },

  runLiveAction: (a) => {
    logActivity("click", `You clicked "${a.title}" (${a.records.length} record${a.records.length === 1 ? "" : "s"})`, "earlier pins were replaced; prompt loaded", describeTouched(panelsTouchedBy("run-playbook")));
    set({ chips: [], pinnedRecordIds: [], pinnedChips: {} }); // each action starts fresh
    const n = a.pinCount ?? 5;
    for (const r of a.records.slice(0, n)) get().pinRecord(r);
    set({
      prompt: a.prompt,
      playbookLabel: a.title,
      activePlaybookId: null,
      leftView: "home",
      liveNbs: null,
      touched: panelsTouchedBy("run-playbook"),
      toast: `Loaded "${a.title}" with ${Math.min(n, a.records.length)} pinned record${Math.min(n, a.records.length) === 1 ? "" : "s"}. Click Run AI Agent.`,
    });
  },

  selectEntity: (key, announce = true) => {
    const e = get().entities[key];
    if (!e) return;
    set((s) => ({
      activeEntityKey: key,
      showOrderStatus: e.workflow.submitOrder === "done",
      nbsSource: null,
      touched: panelsTouchedBy("select-deal"),
      entities: { ...s.entities, [key]: { ...e, customOmSummary: null } },
      ...(announce ? { toast: `Loaded Order Management context for ${e.accountName}.` } : {}),
    }));
  },

  loadDealIntoPrompt: (key, prompt) => {
    const e = get().entities[key];
    set({
      prompt:
        prompt ??
        `Analyze open opportunities, recent touchpoints, and Order Management blockers for ${e.accountName}, and recommend the fastest path to close.`,
      chips: [`#${e.accountName.replace(/\s+/g, "")}`, "Order Readiness", "Live CRM"],
      pinnedRecordIds: [],
      leftView: "home",
    });
    get().selectEntity(key);
  },

  setOrderViewMode: (orderViewMode) => set({ orderViewMode }),

  executeOrder: (action) => {
    const s = get();
    const entity = s.entities[s.activeEntityKey];
    const res = applyOrderAction(entity, action);
    logActivity("click", `You ran the order step "${action}"${res.blocked ? " (blocked by a rule)" : ""}`, res.blocked ? "" : describeTouched(panelsTouchedBy("execute-order")));
    set({
      entities: { ...s.entities, [entity.key]: res.entity },
      showOrderStatus:
        action === "seeStatus" && !res.blocked ? !s.showOrderStatus : (res.showStatus ?? s.showOrderStatus),
      nbsSource: res.blocked ? s.nbsSource : null,
      touched: res.blocked ? s.touched : panelsTouchedBy("execute-order"),
      toast: res.toast || s.toast,
    });
  },
  hideOrderStatus: () => set({ showOrderStatus: false }),

  toggleTask: (index) =>
    set((s) => ({
      touched: panelsTouchedBy("toggle-task"),
      completedTasks: s.completedTasks.includes(index)
        ? s.completedTasks.filter((i) => i !== index)
        : [...s.completedTasks, index],
    })),

  createSfRecord: (objectType, values) => {
    const s = get();
    const merged: Record<string, StoreOption[]> = { ...SF_OBJECT_STORE };
    for (const [k, v] of Object.entries(s.lookupExtras)) merged[k] = [...(merged[k] ?? []), ...v];
    const out = createRecord(objectType, values, merged);
    if (!out.ok) return out.error;
    set((st) => ({
      createdRecords: [out.record, ...st.createdRecords],
      lastCreated: out.record,
      touched: panelsTouchedBy("create-record"),
      lookupExtras: {
        ...st.lookupExtras,
        [objectType]: [...(st.lookupExtras[objectType] ?? []), out.option],
      },
      toast: `${objectType} created (demo only).`,
    }));
    return null;
  },
  recordCreated: (rec) => {
    logActivity("click", `Created ${rec.objectType} "${rec.name}" in Salesforce`, describeTouched(panelsTouchedBy("create-record")));
    set((st) => ({
      createdRecords: [rec, ...st.createdRecords.filter((r) => r.id !== rec.id)],
      lastCreated: rec,
      lookupExtras: {
        ...st.lookupExtras,
        [rec.objectType]: [...(st.lookupExtras[rec.objectType] ?? []), { id: rec.id, label: rec.name }],
      },
      touched: panelsTouchedBy("create-record"),
      toast: `${rec.objectType} created in Salesforce.`,
    }));
  },
  dismissCreated: () => set({ lastCreated: null }),

  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: null }),
}));

export const lookupItemsFor = (extras: Record<string, StoreOption[]>): CrmLookupItem[] => [
  ...CRM_LOOKUP_DATA,
  ...Object.entries(extras).flatMap(([cat, opts]) =>
    opts.map<CrmLookupItem>((o) => ({
      entityKey: null,
      category: cat,
      label: o.label,
      chip: `${cat}: ${o.label.replace(/ \(.*$/, "")}`,
    })),
  ),
];
