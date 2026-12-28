"use client";

import type { ReactNode } from "react";
import { type PanelId, useWorkspaceStore } from "@/store/useWorkspaceStore";

// One light tone per panel so the stack is easy to tell apart at a glance.
const TONES: Record<PanelId, string> = {
  plan: "bg-sr-coral text-sr-navy", // same coral as the logo header
  prompt: "bg-orange-50 text-orange-950",
  nbs: "bg-sky-50 text-sky-950",
  order: "bg-violet-50 text-violet-950",
};

/**
 * Panel with a coloured header bar. Clicking anywhere on the bar shows or hides the panel.
 * The panel the user last clicked or focused gets a coral outline ("active panel").
 * State lives in the store so the data panel can collapse and restore the column.
 */
export function CollapsiblePanel({ id, title, children }: { id: PanelId; title: string; children: ReactNode }) {
  const open = useWorkspaceStore((s) => s.leftPanels[id]);
  const active = useWorkspaceStore((s) => s.activePanel === id);
  const toggle = useWorkspaceStore((s) => s.togglePanel);
  const setActive = useWorkspaceStore((s) => s.setActivePanel);

  return (
    <div
      onPointerDownCapture={() => setActive(id)}
      onFocusCapture={() => setActive(id)}
      className={`rounded-xl border-2 transition-colors ${active ? "border-sr-coral" : "border-transparent"}`}
    >
      <button
        type="button"
        data-panel-toggle
        aria-expanded={open}
        onClick={() => toggle(id)}
        className={`flex w-full items-center justify-between rounded-lg border-l-4 px-4 py-3 text-left text-[17px] font-semibold ${TONES[id]} ${active ? "border-sr-coral" : "border-transparent"} hover:brightness-95`}
      >
        {title}
        <span className="text-xs font-medium opacity-70">{open ? "Hide ▲" : "Show ▼"}</span>
      </button>
      {open && <div className="mt-1.5">{children}</div>}
    </div>
  );
}
