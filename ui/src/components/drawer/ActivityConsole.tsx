"use client";

import { useEffect, useRef, useState } from "react";
import { formatLine, useActivityLog, type LogKind } from "@/lib/activity";

const COLORS: Record<LogKind, string> = {
  click: "text-sky-300",
  panel: "text-slate-400",
  ai: "text-amber-300",
  suggest: "text-emerald-300",
  error: "text-red-400",
  info: "text-slate-300",
};

/** DOS-style running commentary: what you clicked and what was sent to the AI. Never repeats data shown in the panels. */
export function ActivityConsole() {
  const lines = useActivityLog((s) => s.lines);
  const clear = useActivityLog((s) => s.clear);
  const [paused, setPaused] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!paused) end.current?.scrollIntoView({ block: "nearest" });
  }, [lines, paused]);

  return (
    <section aria-label="Live activity" className="overflow-hidden rounded-lg border border-slate-700 bg-slate-950 font-mono text-[11px] leading-relaxed">
      <div className="flex items-center justify-between border-b border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-300">
        <span className="font-semibold">C:\SALES-ROCKET&gt; live activity</span>
        <span className="flex gap-2">
          <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} className="rounded px-1.5 hover:bg-slate-800">
            {paused ? "Resume scroll" : "Pause scroll"}
          </button>
          <button type="button" onClick={clear} className="rounded px-1.5 hover:bg-slate-800">
            Clear
          </button>
        </span>
      </div>
      <div role="log" aria-live="polite" className="h-56 overflow-y-auto px-2.5 py-2">
        {lines.length === 0 ? (
          <p className="text-slate-500">Waiting for activity. Click a chart, pin a record or run the AI agent and the commentary appears here.</p>
        ) : (
          lines.map((l) => (
            <p key={l.id} className={`whitespace-pre-wrap break-words ${COLORS[l.kind]}`}>
              {formatLine(l)}
            </p>
          ))
        )}
        <span className="text-slate-500">_</span>
        <div ref={end} />
      </div>
    </section>
  );
}
