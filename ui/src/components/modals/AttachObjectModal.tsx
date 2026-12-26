"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { ALLOWED_EXTENSIONS, MAX_FILE_BYTES } from "@/lib/file-validator";
import { lookupItemsFor, useWorkspaceStore } from "@/store/useWorkspaceStore";

type Tab = "records" | "files";

export function AttachObjectModal() {
  const { attachModalOpen, closeAttachModal, pinLookup, attachFile, lookupExtras } = useWorkspaceStore();
  const [tab, setTab] = useState<Tab>("records");
  const [query, setQuery] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lookupItemsFor(lookupExtras).filter(
      (i) => !q || i.label.toLowerCase().includes(q) || i.category.toLowerCase().includes(q),
    );
  }, [query, lookupExtras]);

  useEffect(() => {
    if (!attachModalOpen) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAttachModal();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attachModalOpen, closeAttachModal]);

  if (!attachModalOpen) return null;

  function onFiles(list: FileList | null) {
    if (!list) return;
    let firstError: string | null = null;
    for (const f of Array.from(list)) {
      const err = attachFile({ name: f.name, size: f.size, type: f.type });
      if (err && !firstError) firstError = err;
    }
    setFileError(firstError);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={closeAttachModal}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="attach-title"
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id="attach-title" className="text-sm font-semibold text-slate-900">
            + Attach Object
          </h2>
          <button type="button" aria-label="Close" onClick={closeAttachModal} className="rounded p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div role="tablist" aria-label="Attach source" className="flex gap-1 border-b border-slate-200 px-4">
          {(
            [
              ["records", "Salesforce Records"],
              ["files", "Files & Attachments"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`-mb-px border-b-2 px-3 py-2 text-xs font-medium ${
                tab === id ? "border-sr-sage text-sr-sage" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="p-4">
          {tab === "records" ? (
            <div className="space-y-2">
              <label htmlFor="crm-search" className="sr-only">
                Search Salesforce records
              </label>
              <input
                id="crm-search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Account, Opportunity, Contact, Lead, Quote, Order…"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-sr-sage focus:outline-none focus:ring-1 focus:ring-sr-sage"
              />
              <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                {items.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No matching records.</li>}
                {items.map((i) => (
                  <li key={`${i.category}-${i.label}`}>
                    <button
                      type="button"
                      onClick={() => pinLookup(i)}
                      className="w-full rounded-lg border border-slate-200 p-2.5 text-left hover:border-sr-sage/60 hover:bg-slate-50"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{i.category}</span>
                      <span className="block text-xs text-slate-800">{i.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-3">
              <label
                htmlFor="file-input"
                className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-slate-300 p-6 text-center hover:border-sr-sage"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  onFiles(e.dataTransfer.files);
                }}
              >
                <span className="text-xs font-medium text-slate-800">Choose files or drop them here</span>
                <span className="text-[11px] text-slate-500">
                  {ALLOWED_EXTENSIONS.map((x) => x.toUpperCase()).join(", ")} only • max {MAX_FILE_BYTES / (1024 * 1024)} MB each
                </span>
              </label>
              <input
                id="file-input"
                type="file"
                multiple
                accept={ALLOWED_EXTENSIONS.map((x) => `.${x}`).join(",")}
                className="sr-only"
                onChange={(e) => {
                  onFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              {fileError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {fileError}
                </p>
              )}
              <p className="text-[11px] text-slate-500">
                Demo Mode: files are checked in the browser and listed on the prompt. Nothing is uploaded.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
