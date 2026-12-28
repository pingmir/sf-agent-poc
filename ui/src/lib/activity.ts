// Live commentary for the console under Plan Your Day: what the user did, which panels changed, what the AI was asked
// and what it suggested. In memory only: never sent or stored, capped, and it holds no secrets (record names are
// already on screen).
import { create } from "zustand";
import { isDemoMode } from "./config";
import type { Panel } from "./focus";

export type LogKind = "click" | "panel" | "ai" | "suggest" | "error" | "info";
export interface LogLine {
  id: number;
  at: number;
  kind: LogKind;
  text: string;
}

export const MAX_LINES = 200;
const pad = (n: number) => String(n).padStart(2, "0");

/** "[14:03:22] > text". Local time of the user's browser. */
export function formatLine(l: LogLine): string {
  const d = new Date(l.at);
  const mark = l.kind === "click" ? ">" : l.kind === "error" ? "!" : l.kind === "suggest" ? "*" : " ";
  return `[${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}] ${mark} ${l.text}`;
}

const PANEL_NAMES: Record<Panel, string> = { nbs: "Next Best Step", order: "Order Management", plan: "Plan Your Day", related: "Related Records" };
/** "updated: Next Best Step, Order Management" for the panels a click changed ("" when none). */
export const describeTouched = (touched: Panel[]) => (touched.length ? `updated: ${touched.map((p) => PANEL_NAMES[p]).join(", ")}` : "");

/** Appends a line, keeping only the newest MAX_LINES. */
export function appendLine(lines: LogLine[], line: LogLine): LogLine[] {
  const next = [...lines, line];
  return next.length > MAX_LINES ? next.slice(next.length - MAX_LINES) : next;
}

interface ActivityState {
  lines: LogLine[];
  nextId: number;
  add: (kind: LogKind, text: string) => void;
  clear: () => void;
}

export const useActivityLog = create<ActivityState>((set) => ({
  lines: [],
  nextId: 1,
  add: (kind, text) => set((s) => ({ lines: appendLine(s.lines, { id: s.nextId, at: Date.now(), kind, text }), nextId: s.nextId + 1 })),
  clear: () => set({ lines: [] }),
}));

/** Record an event. Demo Mode lines are tagged so nobody mistakes fixtures for Salesforce. */
export function logActivity(kind: LogKind, text: string, ...more: string[]) {
  const add = useActivityLog.getState().add;
  add(kind, isDemoMode ? `[demo] ${text}` : text);
  for (const m of more) if (m) add(kind === "click" ? "panel" : kind, m);
}
