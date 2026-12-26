"use client";

import { useState, type FormEvent } from "react";
import { isDemoMode } from "@/lib/config";
import { SF_CREATE_SCHEMAS, SF_OBJECT_STORE } from "@/lib/mock-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

const OBJECTS = Object.keys(SF_CREATE_SCHEMAS);
const input =
  "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-sr-sage focus:outline-none focus:ring-1 focus:ring-sr-sage";

export function QuickCreateRecord() {
  const { createSfRecord, lastCreated, dismissCreated, lookupExtras } = useWorkspaceStore();
  const [objectType, setObjectType] = useState(OBJECTS[0]);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const schema = SF_CREATE_SCHEMAS[objectType];

  if (!isDemoMode) {
    return (
      <section aria-labelledby="qc-heading" className="rounded-xl bg-sr-create p-3">
        <h3 id="qc-heading" className="text-xs font-semibold text-slate-900">
          Create Record
        </h3>
        <p className="mt-1 text-[11px] text-slate-600">
          Creating Salesforce records from the console is not enabled yet. It needs an approval step before any write.
          Create records in Salesforce for now.
        </p>
      </section>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const values: Record<string, string> = {};
    for (const f of schema) values[f.name] = String(fd.get(f.name) ?? "").trim();
    const err = createSfRecord(objectType, values);
    setError(err);
    if (!err) setFormKey((k) => k + 1);
  }

  return (
    <section aria-labelledby="qc-heading" className="rounded-xl bg-sr-create p-3">
      <h3 id="qc-heading" className="text-xs font-semibold text-slate-900">
        Create Record
      </h3>
      <p className="mb-2 text-[11px] text-slate-600">Mandatory fields and relationships only. Demo Mode: nothing is saved.</p>

      {lastCreated && (
        <div role="status" className="mb-2 rounded-lg border border-emerald-300 bg-white p-2.5 text-[11px]">
          <div className="font-semibold text-emerald-800">{lastCreated.objectType} created (demo)</div>
          <div className="break-all font-mono text-slate-600">{lastCreated.id}</div>
          <div className="mt-1 flex items-center justify-between">
            <SfLink label={`Open ${lastCreated.objectType === "OrderItem" ? "Order Item" : lastCreated.objectType} in Salesforce ↗`} />
            <button type="button" onClick={dismissCreated} className="text-slate-500 hover:underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <form key={`${objectType}-${formKey}`} onSubmit={onSubmit} noValidate className="space-y-2 rounded-lg bg-white/95 p-3">
        <div>
          <label htmlFor="qc-object" className="mb-1 block text-[11px] font-medium text-slate-700">
            Object
          </label>
          <select
            id="qc-object"
            value={objectType}
            onChange={(e) => {
              setObjectType(e.target.value);
              setError(null);
            }}
            className={input}
          >
            {OBJECTS.map((o) => (
              <option key={o} value={o}>
                {o === "OrderItem" ? "Order Item" : o}
              </option>
            ))}
          </select>
        </div>

        {schema.map((f) => {
          const id = `qc-${f.name}`;
          const lookup = f.type === "lookup" ? [...(SF_OBJECT_STORE[f.lookupObject ?? ""] ?? []), ...(lookupExtras[f.lookupObject ?? ""] ?? [])] : [];
          return (
            <div key={f.name}>
              <label htmlFor={id} className="mb-1 block text-[11px] font-medium text-slate-700">
                {f.label}{" "}
                {f.required ? <span className="text-red-600">*</span> : <span className="font-normal text-slate-400">(Optional)</span>}
              </label>
              {f.type === "select" ? (
                <select id={id} name={f.name} defaultValue={f.defaultValue ?? ""} className={input}>
                  <option value="">Select…</option>
                  {f.options?.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : f.type === "lookup" ? (
                <select id={id} name={f.name} defaultValue="" className={input}>
                  <option value="">Select {f.lookupObject}…</option>
                  {lookup.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  name={f.name}
                  type={f.type}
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
          className="w-full rounded-md bg-sr-sage py-2 text-xs font-semibold text-white hover:bg-sr-sage-hover"
        >
          Create {objectType === "OrderItem" ? "Order Item" : objectType}
        </button>
      </form>
    </section>
  );
}
