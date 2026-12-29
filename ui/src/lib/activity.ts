// Live commentary for the console under Plan Your Day: what the user did and what was sent to the AI. It never repeats
// data that is already on screen (results, suggestions, pins). In memory only: never sent or stored, capped, and no secrets (record names are
// already on screen).
import { create } from "zustand";
import { isDemoMode } from "./config";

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
