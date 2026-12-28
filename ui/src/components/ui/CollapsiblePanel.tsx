"use client";

import type { ReactNode } from "react";
import { type PanelId, useWorkspaceStore } from "@/store/useWorkspaceStore";

/**
 * Show/Hide wrapper for the panels in the left column. Collapsed: a slim titled bar. Expanded: the panel with a Hide link above it.
 * State lives in the store so the data panel can collapse and restore the column.
 */
export function CollapsiblePanel({ id, title, children }: { id: PanelId; title: string; children: ReactNode }) {
  const open = useWorkspaceStore((s) => s.leftPanels[id]);
  const toggle = useWorkspaceStore((s) => s.togglePanel);

  if (!open) {
    return (
      <button
        type="button"
        data-panel-toggle
        aria-expanded={false}
        onClick={() => toggle(id)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:border-sr-sage/60"
      >
        {title}
        <span className="text-[11px] font-medium text-slate-500">Show</span>
      </button>
    );
  }
  return (
    <div>
      <div className="mb-1 flex justify-end">
        <button type="button" data-panel-toggle aria-expanded onClick={() => toggle(id)} className="text-[11px] font-medium text-slate-500 hover:text-slate-800">
          Hide {title} ▲
        </button>
      </div>
      {children}
    </div>
  );
}
