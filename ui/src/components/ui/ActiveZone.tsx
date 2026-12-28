"use client";

import type { ReactNode } from "react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

/** A region of the right panel. Clicking or focusing inside makes it the single "active panel" (coral outline), which clears the left-panel highlight. */
export function ActiveZone({ id, children }: { id: `right:${string}`; children: ReactNode }) {
  const active = useWorkspaceStore((s) => s.activePanel === id);
  const setActive = useWorkspaceStore((s) => s.setActivePanel);
  return (
    <div
      onPointerDownCapture={() => setActive(id)}
      onFocusCapture={() => setActive(id)}
      className={`rounded-xl border-2 transition-colors ${active ? "border-sr-coral" : "border-transparent"}`}
    >
      {children}
    </div>
  );
}
