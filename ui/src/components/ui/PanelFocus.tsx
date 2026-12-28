"use client";

import type { ReactNode } from "react";
import { panelStatus, type Panel } from "@/lib/focus";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

/** Marks the panels the last click changed with a green ring and "Just updated". Other panels are left as they are. */
export function PanelFocus({ panel, children }: { panel: Panel; children: ReactNode }) {
  const status = panelStatus(panel, useWorkspaceStore((s) => s.touched));
  if (status !== "updated") return <>{children}</>;
  return (
    <div data-focus={status} className="flex min-h-0 flex-1 flex-col">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">● Just updated</p>
      <div className="flex min-h-0 flex-1 flex-col rounded-xl ring-2 ring-emerald-300/70">{children}</div>
    </div>
  );
}
