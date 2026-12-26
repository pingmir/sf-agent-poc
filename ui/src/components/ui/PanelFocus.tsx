"use client";

import type { ReactNode } from "react";
import { panelStatus, type Panel } from "@/lib/focus";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

/** Tags a panel "Just updated" or "Not updated by this action" (dimmed, data kept) after each click. */
export function PanelFocus({ panel, children }: { panel: Panel; children: ReactNode }) {
  const status = panelStatus(panel, useWorkspaceStore((s) => s.touched));
  if (status === "idle") return <>{children}</>;
  return (
    <div data-focus={status} className={status === "stale" ? "opacity-60 transition-opacity hover:opacity-100" : "transition-opacity"}>
      <p
        className={`mb-1 text-[10px] font-semibold uppercase tracking-wide ${status === "updated" ? "text-emerald-700" : "text-slate-400"}`}
      >
        {status === "updated" ? "● Just updated" : "Not updated by this action"}
      </p>
      <div className={status === "updated" ? "rounded-xl ring-2 ring-emerald-300/70" : ""}>{children}</div>
    </div>
  );
}
