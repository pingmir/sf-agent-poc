"use client";

import { DockableDrawer } from "../drawer/DockableDrawer";
import { RightRail } from "../drawer/RightRail";
import { AttachObjectModal } from "../modals/AttachObjectModal";
import { Toast } from "../ui/Toast";
import { BriefingView } from "../workspace/BriefingView";
import { LeadsView } from "../workspace/LeadsView";
import { PanelFocus } from "@/components/ui/PanelFocus";
import { NextBestStepCard } from "../workspace/NextBestStepCard";
import { OrderManagementCard } from "../workspace/OrderManagementCard";
import { PromptCard } from "../workspace/PromptCard";
import { PlanSections } from "../drawer/PlanYourDayTab";
import { CollapsiblePanel } from "../ui/CollapsiblePanel";
import { DrillPanel } from "../workspace/DrillPanel";
import { ApiError } from "@/lib/api-client";
import { isDemoMode } from "@/lib/config";
import { useInit } from "@/lib/hooks";
import { orgLabel } from "@/lib/live-data";
import { CURRENT_USER } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { TopHeader } from "./TopHeader";

export function AppShell() {
  const leftView = useWorkspaceStore((s) => s.leftView);
  const playbookLabel = useWorkspaceStore((s) => s.playbookLabel);
  const drillOpen = useWorkspaceStore((s) => s.drill !== null);
  const init = useInit();
  const signedOut = init.error instanceof ApiError && init.error.status === 401;

  return (
    <div className="flex h-screen bg-slate-200">
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-sr-canvas shadow-xl">
        <TopHeader activePlaybook={playbookLabel} userName={init.data?.user.name ?? (isDemoMode ? CURRENT_USER : "Salesforce user")} signedOut={signedOut} orgBadge={isDemoMode ? undefined : orgLabel(init.data?.instanceUrl)} />
        {isDemoMode && (
          <div className="bg-amber-100 px-4 py-1 text-center text-[11px] text-amber-900">
            Demo Mode: fixture data only. No Salesforce, LLM or network calls.
          </div>
        )}
        <div className="relative flex min-h-0 flex-1">
          <main className="flex min-w-0 flex-[3] basis-0 flex-col overflow-hidden p-4">
            <div className={`space-y-4 overflow-y-auto ${drillOpen ? "max-h-[55%] shrink-0 pb-4" : "min-h-0 flex-1"}`}>
              {leftView === "home" && (
                <>
                  <CollapsiblePanel id="plan" title="Plan Your Day">
                    <section aria-labelledby="plan-main-heading" className="rounded-xl border border-slate-200 bg-white p-4">
                      <h2 id="plan-main-heading" className="mb-3 text-sm font-semibold text-slate-900">Plan Your Day</h2>
                      <PlanSections variant="main" />
                    </section>
                  </CollapsiblePanel>
                  <CollapsiblePanel id="prompt" title="Prompt">
                    <PromptCard />
                  </CollapsiblePanel>
                  <CollapsiblePanel id="nbs" title="Next Best Step">
                    <PanelFocus panel="nbs">
                      <NextBestStepCard />
                    </PanelFocus>
                  </CollapsiblePanel>
                  <CollapsiblePanel id="order" title="Order Management">
                    <PanelFocus panel="order">
                      <OrderManagementCard />
                    </PanelFocus>
                  </CollapsiblePanel>
                </>
              )}
              {leftView === "briefing" && <BriefingView />}
              {leftView === "leads" && <LeadsView />}
            </div>
            <DrillPanel />
          </main>
          <DockableDrawer />
          <RightRail />
        </div>
      </div>
      <AttachObjectModal />
      <Toast />
    </div>
  );
}
