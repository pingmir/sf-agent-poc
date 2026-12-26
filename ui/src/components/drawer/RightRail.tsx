"use client";

import { Building2, CalendarCheck, ChevronLeft, Home, Package, Zap } from "lucide-react";
import type { ComponentType } from "react";
import type { RailTab } from "@/lib/types";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

const TABS: { id: RailTab; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "Home", Icon: Home },
  { id: "plan", label: "Plan Your Day", Icon: CalendarCheck },
  { id: "actions", label: "Sales Actions", Icon: Zap },
  { id: "order-actions", label: "Order Actions", Icon: Package },
  { id: "salesforce", label: "Salesforce", Icon: Building2 },
];

export function RightRail() {
  const { railTab, leftView, drawerCollapsed, selectRailTab, toggleCollapse } = useWorkspaceStore();

  return (
    <nav aria-label="Workspace navigation" className="flex w-12 shrink-0 flex-col items-center gap-1.5 border-l border-slate-200 bg-slate-100 py-3">
      {drawerCollapsed && (
        <button
          type="button"
          aria-label="Expand right panel"
          onClick={toggleCollapse}
          className="mb-1 rounded-md p-1 text-slate-500 hover:bg-slate-200"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
      )}
      {TABS.map(({ id, label, Icon }) => {
        const active = id === "home" ? leftView === "home" : !drawerCollapsed && railTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={active}
            title={label}
            onClick={() => selectRailTab(id)}
            className={`flex w-9 flex-col items-center gap-1.5 rounded-lg py-3 text-[11px] font-medium transition ${
              active
                ? id === "home"
                  ? "border border-sr-sage/40 bg-emerald-50 text-sr-sage"
                  : "bg-sr-sage text-white shadow-xs hover:bg-sr-sage-hover"
                : "text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
            <span className="[writing-mode:vertical-rl]">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
