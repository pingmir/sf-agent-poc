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
  const init = useInit();
  const signedOut = init.error instanceof ApiError && init.error.status === 401;

  return (
    <div className="flex h-screen justify-center bg-slate-200">
      <div className="relative flex h-full w-full max-w-[1400px] flex-col overflow-hidden bg-sr-canvas shadow-xl">
        <TopHeader activePlaybook={playbookLabel} userName={init.data?.user.name ?? (isDemoMode ? CURRENT_USER : "Salesforce user")} signedOut={signedOut} orgBadge={isDemoMode ? undefined : orgLabel(init.data?.instanceUrl)} />
        {isDemoMode && (
          <div className="bg-amber-100 px-4 py-1 text-center text-[11px] text-amber-900">
            Demo Mode: fixture data only. No Salesforce, LLM or network calls.
          </div>
        )}
        <div className="relative flex min-h-0 flex-1">
          <main className="min-w-0 flex-1 overflow-y-auto p-4">
            <div className="mx-auto w-full max-w-4xl space-y-4">
              {leftView === "home" && (
                <>
                  <PromptCard />
                  <PanelFocus panel="nbs">
                    <NextBestStepCard />
                  </PanelFocus>
                  <PanelFocus panel="order">
                    <OrderManagementCard />
                  </PanelFocus>
                </>
              )}
              {leftView === "briefing" && <BriefingView />}
              {leftView === "leads" && <LeadsView />}
            </div>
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
