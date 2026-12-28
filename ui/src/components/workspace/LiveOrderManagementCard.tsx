"use client";

import { useExecuteOrder, useInit } from "@/lib/hooks";
import { activeRecord, liveOrderSteps } from "@/lib/live-data";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { SfLink } from "../ui/SfLink";

/** Live mode: works on the pinned Opportunity, Quote or Order. Steps unlock from the record's real status. */
export function LiveOrderManagementCard() {
  const pinned = useWorkspaceStore((s) => s.pinnedRecordIds);
  const records = useInit().data?.records ?? [];
  const { run, pending } = useExecuteOrder();
  const rec = activeRecord(records, pinned);

  return (
    <section aria-labelledby="om-heading" className="rounded-xl border border-sr-sage/50 bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 id="om-heading" className="text-sm font-semibold text-slate-900">
            Order Management
          </h2>
          <p className="text-[11px] text-slate-500">{rec ? `${rec.type} • ${rec.status ?? "no status"}` : "No record selected"}</p>
        </div>
        {rec && <SfLink label={`Open ${rec.type} in Salesforce ↗`} object={rec.type} id={rec.id} />}
      </div>

      {!rec ? (
        <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          Pin an Opportunity, Quote or Order from <strong>Related Records</strong> (Salesforce tab) to work on it here.
        </p>
      ) : (
        <>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="text-sm font-medium text-slate-900">{rec.name}</div>
            {rec.detail && <div className="text-[11px] text-slate-500">{rec.detail}</div>}
          </div>
          {liveOrderSteps(rec.type, rec.status).length === 0 ? (
            <p className="mt-3 text-xs text-slate-600">No order steps apply to an {rec.type}. Use the link to review it in Salesforce.</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {liveOrderSteps(rec.type, rec.status).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  disabled={!s.enabled || pending}
                  title={s.reason}
                  onClick={() => run(s.key)}
                  className="rounded-md bg-sr-sage px-3 py-2 text-xs font-semibold text-white hover:bg-sr-sage-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
