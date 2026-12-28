"use client";

import { X } from "lucide-react";
import { amountOf } from "@/lib/live-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

/** Reusable data panel at the bottom of the screen. Shows the records behind whichever chart point was clicked last. */
export function DrillPanel() {
  const drill = useWorkspaceStore((s) => s.drill);
  const close = useWorkspaceStore((s) => s.closeDrill);
  const analyzeRecord = useWorkspaceStore((s) => s.analyzeRecord);
  if (!drill) return null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section aria-label="Chart data" className="max-h-[40vh] shrink-0 overflow-y-auto border-t-2 border-sr-sage bg-white shadow-[0_-4px_12px_rgba(15,23,42,0.08)]">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <h2 className="text-xs font-semibold text-slate-900">{drill.title}</h2>
        <button type="button" onClick={close} aria-label="Close data panel" className="rounded p-1 text-slate-500 hover:bg-slate-100">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {drill.records.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">No records for this selection.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-1.5 font-semibold">Deal</th>
                <th scope="col" className="px-3 py-1.5 font-semibold">Account</th>
                <th scope="col" className="px-3 py-1.5 font-semibold">Stage</th>
                <th scope="col" className="px-3 py-1.5 text-right font-semibold">Amount</th>
                <th scope="col" className="px-3 py-1.5 font-semibold">Close date</th>
                <th scope="col" className="px-3 py-1.5 font-semibold">Last activity</th>
                <th scope="col" className="px-4 py-1.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drill.records.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-1.5 font-medium text-slate-800">{r.name}</td>
                  <td className="px-3 py-1.5 text-slate-600">{r.accountName ?? "–"}</td>
                  <td className="px-3 py-1.5 text-slate-600">{r.status ?? r.type}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{amountOf(r) != null ? `$${(amountOf(r) as number).toLocaleString("en-US")}` : "–"}</td>
                  <td className={`px-3 py-1.5 tabular-nums ${r.closeDate && r.closeDate < today ? "font-semibold text-red-700" : "text-slate-600"}`}>{r.closeDate ?? "–"}</td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-600">{r.lastActivity ?? "None logged"}</td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-right">
                    <SfLink label="Open ↗" object={r.type} id={r.id} className="mr-3" />
                    <button type="button" onClick={() => analyzeRecord(r)} className="rounded-md bg-sr-sage px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sr-sage-hover">
                      Analyze
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
