"use client";

import { isDemoMode } from "@/lib/config";
import { ORDER_PLAYBOOKS, PLAYBOOKS } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { LiveOrderActions } from "./LiveOrderActions";
import { LiveSalesActions } from "./LiveSalesActions";

export function PlaybooksTab({ kind }: { kind: "sales" | "order" }) {
  if (!isDemoMode) return kind === "sales" ? <LiveSalesActions /> : <LiveOrderActions />;
  return <DemoPlaybooks kind={kind} />;
}

function DemoPlaybooks({ kind }: { kind: "sales" | "order" }) {
  const { activePlaybookId, activeOrderPlaybookId, runPlaybook } = useWorkspaceStore();
  const list = kind === "sales" ? PLAYBOOKS : ORDER_PLAYBOOKS;
  const activeId = kind === "sales" ? activePlaybookId : activeOrderPlaybookId;

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        {!isDemoMode
          ? "Selecting a playbook fills the Prompt. Click Run AI Agent to analyze your live Salesforce data."
          : kind === "sales"
          ? "8 curated sales intelligence playbooks. Selecting one fills the Prompt and updates Next Best Step and Order Management."
          : "6 curated Quote-to-Cash playbooks. Selecting one syncs Prompt, Next Best Step and Order Management."}
      </p>
      <ul className="space-y-2">
        {list.map((pb) => {
          const active = pb.id === activeId;
          return (
            <li key={pb.id}>
              <button
                type="button"
                aria-current={active}
                onClick={() => runPlaybook(kind, pb.id)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  active
                    ? "border-sr-sage bg-emerald-50/70"
                    : "border-slate-200 bg-white hover:border-sr-sage/60 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">{pb.title}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{pb.desc}</div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
