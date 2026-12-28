"use client";

import { ChevronRight, PanelRight, PictureInPicture2 } from "lucide-react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { PanelFocus } from "@/components/ui/PanelFocus";
import { PlanYourDayTab } from "./PlanYourDayTab";
import { PlaybooksTab } from "./PlaybooksTab";
import { SalesforceTab } from "./SalesforceTab";

const TITLES = {
  plan: "Plan Your Day",
  actions: "Sales Actions",
  "order-actions": "Order Actions",
  salesforce: "Salesforce",
} as const;

export function DockableDrawer() {
  const { railTab, drawerCollapsed, drawerDocked, toggleCollapse, toggleDock, activePanel, setActivePanel } = useWorkspaceStore();
  if (drawerCollapsed) return null;

  const placement = drawerDocked
    ? "relative flex-[2] basis-0 min-w-[340px]"
    : "absolute right-2 top-2 bottom-2 z-30 w-[420px] shrink-0 rounded-xl border shadow-2xl";

  return (
    <aside
      aria-label={`${TITLES[railTab]} panel`}
      className={`flex h-full flex-col border-l border-slate-200/90 bg-white ${placement}`}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{TITLES[railTab]}</h2>
          <span className="text-[11px] text-slate-500">{drawerDocked ? "Docked panel" : "Floating overlay"}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleDock}
            aria-label={drawerDocked ? "Undock panel as floating overlay" : "Dock panel side by side"}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
          >
            {drawerDocked ? <PictureInPicture2 className="h-4 w-4" aria-hidden /> : <PanelRight className="h-4 w-4" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Collapse right panel"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
      <div
        onPointerDownCapture={() => setActivePanel(`right:${railTab}`)}
        className={`flex min-h-0 flex-1 flex-col overflow-y-auto p-4 ${activePanel === `right:${railTab}` ? "ring-2 ring-inset ring-sr-coral" : ""}`}
      >
        {railTab === "plan" && (
          <PanelFocus panel="plan">
            <PlanYourDayTab />
          </PanelFocus>
        )}
        {railTab === "actions" && <PlaybooksTab kind="sales" />}
        {railTab === "order-actions" && <PlaybooksTab kind="order" />}
        {railTab === "salesforce" && (
          <PanelFocus panel="related">
            <SalesforceTab />
          </PanelFocus>
        )}
      </div>
    </aside>
  );
}
