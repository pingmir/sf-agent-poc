"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { ALLOWED_EXTENSIONS, MAX_FILE_BYTES, formatBytes, validateAttachment } from "@/lib/file-validator";
import { useDebounced, useSearch, useUploadFile } from "@/lib/hooks";
import { isDemoMode } from "@/lib/config";
import { CRM_LOOKUP_DATA } from "@/lib/mock-data";
import type { SearchResponseHit } from "@/lib/schemas";
import { lookupItemsFor, useWorkspaceStore } from "@/store/useWorkspaceStore";

type Tab = "records" | "files";

export function AttachObjectModal() {
  const { attachModalOpen, closeAttachModal, pinLookup, pinRecord, attachFile, lookupExtras, showToast } =
    useWorkspaceStore();
  const [tab, setTab] = useState<Tab>("records");
  const [query, setQuery] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [pending, setPending] = useState<File | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const term = useDebounced(query);
  const search = useSearch(term);
  const upload = useUploadFile();

  // Empty query: show the local list. 2+ characters: show what the server found.
  // Live mode never lists fixture records: the list is empty until a search runs.
  const localItems = useMemo(() => (isDemoMode ? lookupItemsFor(lookupExtras) : []), [lookupExtras]);
  const searching = term.trim().length >= 2;

  useEffect(() => {
    if (!attachModalOpen) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAttachModal();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attachModalOpen, closeAttachModal]);

  if (!attachModalOpen) return null;

  function pickHit(h: SearchResponseHit) {
    // Demo hits carry the fixture chip as their id; live hits carry a real Salesforce Id.
    const demoItem = CRM_LOOKUP_DATA.find((i) => i.chip === h.id);
    if (demoItem) pinLookup(demoItem);
    else pinRecord(h);
  }

  function onFiles(list: FileList | null) {
    const f = list?.[0];
    if (!f) return;
    const check = validateAttachment({ name: f.name, size: f.size, type: f.type });
    if (!check.ok) {
      setPending(null);
      setFileError(check.error);
      return;
    }
    setFileError(null);
    setPending(f); // nothing is sent until the user confirms below
  }

  function confirmUpload() {
    if (!pending) return;
    upload.mutate(
      { file: pending, confirmed: true },
      {
        onSuccess: (r) => {
          attachFile({ name: pending.name, size: pending.size, type: pending.type });
          showToast(r.demo ? `Demo Mode: ${pending.name} validated, nothing was uploaded.` : `Uploaded ${pending.name} to Salesforce.`);
          setPending(null);
        },
        onError: (e) => setFileError(e.message),
      },
    );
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
                maxLength={100}
                placeholder="Search Account, Opportunity, Contact, Lead, Quote, Order…"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-sr-sage focus:outline-none focus:ring-1 focus:ring-sr-sage"
              />
              <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                {searching && search.isFetching && <li className="py-4 text-center text-xs text-slate-500">Searching…</li>}
                {searching && search.isError && (
                  <li role="alert" className="py-4 text-center text-xs text-red-600">
                    {search.error.message}
                  </li>
                )}
                {searching &&
                  search.data?.map((h) => (
                    <li key={`${h.type}-${h.id}`}>
                      <button
                        type="button"
                        onClick={() => pickHit(h)}
                        className="w-full rounded-lg border border-slate-200 p-2.5 text-left hover:border-sr-sage/60 hover:bg-slate-50"
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{h.type}</span>
                        <span className="block text-xs text-slate-800">{h.name}</span>
                      </button>
                    </li>
                  ))}
                {searching && search.isSuccess && search.data.length === 0 && (
                  <li className="py-6 text-center text-xs text-slate-500">No matching records.</li>
                )}
                {!searching &&
                  localItems.map((i) => (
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
                <span className="text-xs font-medium text-slate-800">Choose a file or drop it here</span>
                <span className="text-[11px] text-slate-500">
                  {ALLOWED_EXTENSIONS.map((x) => x.toUpperCase()).join(", ")} only • max {MAX_FILE_BYTES / (1024 * 1024)} MB
                </span>
              </label>
              <input
                id="file-input"
                type="file"
                accept={ALLOWED_EXTENSIONS.map((x) => `.${x}`).join(",")}
                className="sr-only"
                onChange={(e) => {
                  onFiles(e.target.files);
                  e.target.value = "";
                }}
              />

              {pending && (
                <div role="group" aria-label="Confirm upload" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs text-amber-900">
                    <strong>{pending.name}</strong> ({formatBytes(pending.size)}) will be saved as a File in Salesforce. This
                    creates a record in your org.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={confirmUpload}
                      disabled={upload.isPending}
                      className="rounded-md bg-sr-sage px-3 py-1.5 text-xs font-semibold text-white hover:bg-sr-sage-hover disabled:opacity-60"
                    >
                      {upload.isPending ? "Uploading…" : "Confirm upload"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPending(null)}
                      disabled={upload.isPending}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {fileError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {fileError}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
