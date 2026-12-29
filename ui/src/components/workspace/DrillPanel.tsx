"use client";

import { Pin, PinOff, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { amountOf } from "@/lib/live-data";
import { drillParts } from "@/lib/plan-charts";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

/** Reusable data panel at the bottom of the screen. Shows the records behind whichever chart point was clicked last. */
export function DrillPanel() {
  const drill = useWorkspaceStore((s) => s.drill);
  const close = useWorkspaceStore((s) => s.closeDrill);
  const analyzeRecord = useWorkspaceStore((s) => s.analyzeRecord);
  const docked = useWorkspaceStore((s) => s.drillDocked);
  const toggleDock = useWorkspaceStore((s) => s.toggleDrillDock);
  const active = useWorkspaceStore((s) => s.activePanel === "drill");
  const setActive = useWorkspaceStore((s) => s.setActivePanel);
  const isOpen = drill !== null;
  const panelRef = useRef<HTMLElement>(null);
  const drillKey = drill?.key;

  // Move focus to the panel whenever a new chart point opens it.
  useEffect(() => {
    if (drillKey) panelRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [drillKey]);

  // Unless docked: any click outside the panel and the charts closes it, and so does Esc.
  useEffect(() => {
    if (!isOpen || docked) return;
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || e.target.closest("[data-drill-panel],[data-drill-source]")) return;
      // A left-panel header the user is toggling keeps the panels as they are; any other click restores them.
      close(!e.target.closest("[data-panel-toggle]"));
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, docked, close]);

  if (!drill) return null;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section ref={panelRef} aria-label="Chart data" data-drill-panel onPointerDownCapture={() => setActive("drill")} className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border-2 bg-white ${active ? "border-sr-coral" : "border-sr-sage"}`}>
      <div className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-slate-900">{(() => {
              const { from, name } = drillParts(drill.source, drill.title);
              return (
                <>
                  {from && <span className="text-lg font-bold">{from} &gt; </span>}
                  {name}
                </>
              );
            })()}
          </h2>
          <p className="truncate text-[11px] text-slate-500">Opened from: {drill.source}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleDock}
            aria-pressed={docked}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${docked ? "bg-emerald-100 text-emerald-900" : "text-slate-600 hover:bg-slate-100"}`}
            title={docked ? "Docked: stays open when you click elsewhere" : "Keep this panel open when you click elsewhere"}
          >
            {docked ? <PinOff className="h-3.5 w-3.5" aria-hidden /> : <Pin className="h-3.5 w-3.5" aria-hidden />}
            {docked ? "Undock" : "Dock"}
          </button>
          <button type="button" onClick={() => close()} aria-label="Close data panel" className="rounded p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
      {drill.records.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">No records for this selection.</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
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
