"use client";

import { FileText, Paperclip, Play, X } from "lucide-react";
import { formatBytes } from "@/lib/file-validator";
import { useRunAgent } from "@/lib/hooks";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function PromptCard() {
  const s = useWorkspaceStore();
  const run = useRunAgent();

  return (
    <section aria-labelledby="prompt-heading" className="rounded-xl bg-sr-prompt p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="prompt-heading" className="text-sm font-semibold text-slate-900">
          Prompt
        </h2>
        <span className="text-[11px] text-slate-600">Playbook: {s.playbookLabel}</span>
      </div>

      <label htmlFor="prompt-textarea" className="sr-only">
        Prompt
      </label>
      <textarea
        id="prompt-textarea"
        value={s.prompt}
        onChange={(e) => s.setPrompt(e.target.value)}
        rows={4}
        placeholder="Ask about a deal, account or order…"
        className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-sr-sage focus:outline-none focus:ring-1 focus:ring-sr-sage"
      />

      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Context chips">
        {s.chips.map((c) => (
          <li key={c} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-700 shadow-xs">
            {c}
            <button type="button" aria-label={`Remove ${c}`} onClick={() => s.removeChip(c)} className="text-slate-400 hover:text-slate-700">
              <X className="h-3 w-3" aria-hidden />
            </button>
          </li>
        ))}
        {Object.keys(s.pinnedChips).length > 0 && (
          <li>
            <button type="button" onClick={s.clearPins} className="rounded-full border border-slate-400/60 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white">
              Clear all pins
            </button>
          </li>
        )}
        {s.attachedFiles.map((f) => (
          <li key={f.name} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-700 shadow-xs">
            <FileText className="h-3 w-3 text-slate-500" aria-hidden />
            {f.name} <span className="text-slate-400">({formatBytes(f.size)})</span>
            <button type="button" aria-label={`Remove ${f.name}`} onClick={() => s.removeFile(f.name)} className="text-slate-400 hover:text-slate-700">
              <X className="h-3 w-3" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={s.openAttachModal}
            className="flex items-center gap-1.5 rounded-md border border-slate-400/60 bg-white/70 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-white"
          >
            <Paperclip className="h-3.5 w-3.5" aria-hidden />+ Attach Object
          </button>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-700">
            <input
              type="checkbox"
              checked={s.includeSfData}
              onChange={(e) => s.setIncludeSfData(e.target.checked)}
              className="accent-[#618873]"
            />
            Include Salesforce data (bring in related records)
          </label>
        </div>
        <button
          type="button"
          onClick={() => run.mutate()}
          disabled={run.isPending || s.reasoning}
          aria-busy={run.isPending || s.reasoning}
          className="flex items-center gap-1.5 rounded-md bg-sr-navy px-4 py-2 text-xs font-semibold text-white hover:bg-[#173a5c] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Play className="h-3.5 w-3.5" aria-hidden />
          {run.isPending || s.reasoning ? "Running…" : "Run AI Agent"}
        </button>
      </div>
    </section>
  );
}
