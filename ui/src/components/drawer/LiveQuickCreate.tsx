"use client";

import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api-client";
import { useCreateRecord, useInit } from "@/lib/hooks";
import { LIVE_SCHEMAS, RECORD_OBJECTS, validateRecordFields, type RecordObject } from "@/lib/record-schemas";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

const input =
  "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-sr-sage focus:outline-none focus:ring-1 focus:ring-sr-sage";
const pretty = (o: string) => (o === "OrderItem" ? "Order Item" : o);

/** Real Quick Create (PRD 4.6). The Create click is the user's approval of the Salesforce write. */
export function LiveQuickCreate() {
  const { lastCreated, dismissCreated, recordCreated, createdRecords } = useWorkspaceStore();
  const records = useInit().data?.records ?? [];
  const create = useCreateRecord();
  const [object, setObject] = useState<RecordObject>("Account");
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  // One key per attempt: a double click or a retry cannot create two records.
  const attempt = useRef<string>(crypto.randomUUID());
  const schema = LIVE_SCHEMAS[object];

  const options = (type: string) => {
    const seen = new Set<string>();
    return [
      ...createdRecords.filter((r) => r.objectType === type).map((r) => ({ id: r.id, label: `${r.name} (new)` })),
      ...records.filter((r) => r.type === type).map((r) => ({ id: r.id, label: r.name })),
    ].filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)));
  };

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (create.isPending) return;
    const fd = new FormData(e.currentTarget);
    const fields: Record<string, string> = {};
    for (const f of schema) fields[f.name] = String(fd.get(f.name) ?? "").trim();
    const check = validateRecordFields(object, fields);
    if (!check.ok) return setError(check.error);
    setError(null);
    create.mutate(
      { object, fields, idempotencyKey: attempt.current, confirmed: true },
      {
        onSuccess: ({ id }) => {
          const name = fields.Name || fields.Subject || [fields.FirstName, fields.LastName].filter(Boolean).join(" ") || `New ${pretty(object)}`;
          recordCreated({ objectType: object, id, name, summary: `SF ID: ${id}` });
          attempt.current = crypto.randomUUID();
          setFormKey((k) => k + 1);
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : "Could not create the record."),
      },
    );
  }

  return (
    <section aria-labelledby="qc-heading" className="rounded-xl bg-sr-create p-3">
      <h3 id="qc-heading" className="text-xs font-semibold text-slate-900">
        Create Record
      </h3>
      <p className="mb-2 text-[11px] text-slate-600">Mandatory fields and relationships only. Creates a real record in Salesforce.</p>

      {lastCreated && (
        <div role="status" className="mb-2 rounded-lg border border-emerald-300 bg-white p-2.5 text-[11px]">
          <div className="font-semibold text-emerald-800">{pretty(lastCreated.objectType)} created</div>
          <div className="break-all font-mono text-slate-600">{lastCreated.id}</div>
          <div className="mt-1 flex items-center justify-between">
            <SfLink label={`Open ${pretty(lastCreated.objectType)} in Salesforce ↗`} object={lastCreated.objectType} id={lastCreated.id} />
            <button type="button" onClick={dismissCreated} className="text-slate-500 hover:underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <form key={`${object}-${formKey}`} onSubmit={onSubmit} noValidate className="space-y-2 rounded-lg bg-white/95 p-3">
        <div>
          <label htmlFor="qc-object" className="mb-1 block text-[11px] font-medium text-slate-700">
            Object
          </label>
          <select id="qc-object" value={object} onChange={(e) => { setObject(e.target.value as RecordObject); setError(null); }} className={input}>
            {RECORD_OBJECTS.map((o) => (
              <option key={o} value={o}>
                {pretty(o)}
              </option>
            ))}
          </select>
        </div>

        {schema.map((f) => {
          const id = `qc-${f.name}`;
          return (
            <div key={f.name}>
              <label htmlFor={id} className="mb-1 block text-[11px] font-medium text-slate-700">
                {f.label} {f.required ? <span className="text-red-600">*</span> : <span className="font-normal text-slate-400">(Optional)</span>}
              </label>
              {f.type === "select" ? (
                <select id={id} name={f.name} defaultValue={f.defaultValue ?? ""} className={input}>
                  <option value="">Select…</option>
                  {f.options?.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              ) : f.type === "lookup" ? (
                <select id={id} name={f.name} defaultValue="" className={input}>
                  <option value="">Select {f.lookupObject}…</option>
                  {options(f.lookupObject ?? "").map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  name={f.name}
                  type={f.type === "id" ? "text" : f.type}
                  inputMode={f.type === "number" ? "decimal" : undefined}
                  defaultValue={f.defaultValue ?? ""}
                  placeholder={f.placeholder}
                  className={input}
                />
              )}
            </div>
          );
        })}

        {error && (
          <p role="alert" className="text-[11px] font-medium text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={create.isPending}
          className="w-full rounded-md bg-sr-sage py-2 text-xs font-semibold text-white hover:bg-sr-sage-hover disabled:opacity-60"
        >
          {create.isPending ? "Creating…" : `Create ${pretty(object)} in Salesforce`}
        </button>
      </form>
    </section>
  );
}
