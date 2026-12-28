"use client";

import { Check } from "lucide-react";
import { isDemoMode } from "@/lib/config";
import { useExecuteOrder } from "@/lib/hooks";
import { ORDER_META } from "@/lib/mock-data";
import { WORKFLOW_ACTIONS, activeAction, preflightGates, readinessPct } from "@/lib/order-flow";
import type { OrderEntity, StepState } from "@/lib/types";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { LiveOrderManagementCard } from "./LiveOrderManagementCard";
import { PipelineBreadcrumb } from "./PipelineBreadcrumb";

const TRACKER = ["Order Received", "Billing & ERP Sync", "Tenant Provisioning", "Customer Live"];

const stepStyle: Record<StepState, string> = {
  done: "border-emerald-300 bg-emerald-50 text-emerald-800",
  active: "border-sr-blue bg-blue-50 text-sr-blue",
  pending: "border-slate-200 bg-slate-50 text-slate-400",
};
const stepLabel: Record<StepState, string> = { done: "Done", active: "Next", pending: "Pending" };

export function OrderManagementCard() {
  return isDemoMode ? <DemoOrderManagementCard /> : <LiveOrderManagementCard />;
}

function DemoOrderManagementCard() {
  const { entities, activeEntityKey, orderViewMode, setOrderViewMode, showOrderStatus, hideOrderStatus } =
    useWorkspaceStore();
  const e = entities[activeEntityKey];
  const meta = ORDER_META[e.key];
  const command = orderViewMode === "command";
  const accent = command ? "bg-sr-sage" : "bg-sr-blue";
  const next = activeAction(e);
  const nextAction = WORKFLOW_ACTIONS.find((a) => a.key === next)!;
  const gates = preflightGates(e, meta);
  const summary =
    e.customOmSummary ??
    `${e.accountName}: ${e.products}. ${e.dealStatus}.`;

  return (
    <section
      aria-labelledby="om-heading"
      className={`rounded-xl border bg-white p-4 ${command ? "border-sr-sage/50" : "border-sr-blue/40"}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="om-heading" className="text-sm font-semibold text-slate-900">
            Order Management
          </h2>
          <p className="text-[11px] text-slate-500">{e.badge}</p>
        </div>
        <div role="group" aria-label="Order view mode" className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
          <button
            type="button"
            aria-pressed={command}
            onClick={() => setOrderViewMode("command")}
            className={`rounded-md px-3 py-1.5 ${command ? "bg-sr-sage text-white" : "text-slate-600"}`}
          >
            Order Command
          </button>
          <button
            type="button"
            aria-pressed={!command}
            onClick={() => setOrderViewMode("standard")}
            className={`rounded-md px-3 py-1.5 ${!command ? "bg-sr-blue text-white" : "text-slate-600"}`}
          >
            Standard Flow
          </button>
        </div>
      </div>

      <PipelineBreadcrumb entity={e} accent={accent} />
      <p className="mt-2 text-xs text-slate-600">{summary}</p>

      {command ? <CommandView e={e} gates={gates} next={nextAction} /> : <StandardView e={e} meta={meta} />}

      {showOrderStatus && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">Fulfillment Tracker • {e.orderId}</h3>
            <button type="button" onClick={hideOrderStatus} className="text-[11px] text-slate-500 hover:underline">
              Hide
            </button>
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TRACKER.map((t, i) => {
              const done = e.workflow.submitOrder === "done" && i < 2;
              const active = e.workflow.submitOrder === "done" && i === 2;
              return (
                <li
                  key={t}
                  className={`rounded-md border px-2 py-1.5 text-[11px] font-medium ${
                    done ? stepStyle.done : active ? stepStyle.active : stepStyle.pending
                  }`}
                >
                  {done && <Check className="mr-1 inline h-3 w-3" aria-hidden />}
                  {t}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

function CommandView({
  e,
  gates,
  next,
}: {
  e: OrderEntity;
  gates: ReturnType<typeof preflightGates>;
  next: (typeof WORKFLOW_ACTIONS)[number];
}) {
  const { run: executeOrder, pending } = useExecuteOrder();
  const meta = ORDER_META[e.key];
  const pct = readinessPct(e);
  const passed = gates.filter((g) => g.ok).length;

  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-3">
        <div className="text-2xl font-semibold text-sr-sage">{pct}%</div>
        <div className="flex-1">
          <div className="text-xs font-medium text-slate-800">Order Readiness</div>
          <div
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Order readiness"
            className="mt-1 h-1.5 w-full rounded-full bg-slate-200"
          >
            <div className="h-1.5 rounded-full bg-sr-sage" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="text-[11px] text-slate-500">{passed} of 4 gates cleared</div>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2" aria-label="Pre-flight readiness gates">
        {gates.map((g) => (
          <li
            key={g.title}
            className={`flex items-start gap-2 rounded-lg border p-2.5 ${
              g.active ? "border-sr-sage/60 bg-white shadow-xs" : "border-slate-200 bg-white"
            }`}
          >
            <span
              aria-hidden
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                g.ok ? "bg-emerald-100 text-emerald-700" : g.active ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-400"
              }`}
            >
              {g.ok ? "✓" : g.active ? "!" : "•"}
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-slate-800">{g.title}</span>
              <span className="block text-[11px] text-slate-500">{g.detail}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sr-sage/10 p-3">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-slate-500">Primary action</div>
          <div className="text-sm font-semibold text-slate-900">{next.label}</div>
          <div className="text-[11px] text-slate-500">{meta.billingTerms}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600">{meta.sla}</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => executeOrder(next.key)}
            className="rounded-md bg-sr-sage px-4 py-2 text-xs font-semibold text-white hover:bg-sr-sage-hover"
          >
            {next.label}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" aria-label="Milestones">
        {WORKFLOW_ACTIONS.map((a) => (
          <span key={a.key} className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${stepStyle[e.workflow[a.key]]}`}>
            {a.label} • {stepLabel[e.workflow[a.key]]}
          </span>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <caption className="mb-1 text-left text-xs font-semibold text-slate-900">Commercial &amp; Line-Item Snapshot</caption>
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 pr-2 font-medium">Product</th>
              <th className="py-1 pr-2 font-medium">Qty</th>
              <th className="py-1 pr-2 font-medium">Term</th>
              <th className="py-1 pr-2 font-medium">Discount</th>
              <th className="py-1 text-right font-medium">Net</th>
            </tr>
          </thead>
          <tbody>
            {meta.lineItems.map((li) => (
              <tr key={li.sku} className="border-t border-slate-100 text-slate-700">
                <td className="py-1.5 pr-2">{li.sku}</td>
                <td className="py-1.5 pr-2">{li.qty}</td>
                <td className="py-1.5 pr-2">{li.term}</td>
                <td className={`py-1.5 pr-2 ${parseInt(li.discount, 10) > 15 ? "font-semibold text-amber-700" : ""}`}>{li.discount}</td>
                <td className="py-1.5 text-right font-medium">{li.net}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StandardView({ e, meta }: { e: OrderEntity; meta: (typeof ORDER_META)[keyof typeof ORDER_META] }) {
  const { run: executeOrder, pending } = useExecuteOrder();
  const cards = [
    { title: "Account & Deal", lines: [e.accountName, `${e.dealValue} • ${e.dealStatus}`] },
    { title: "Products Configured", lines: [e.products, meta.billingTerms] },
    { title: "Quote & Clearance", lines: [e.quoteId, e.quoteClearance] },
    { title: "Approvals & Order", lines: [`${e.approvalReason} • ${e.approvalStatus}`, `${e.orderId} • ${e.orderStatus}`] },
  ];
  return (
    <div className="mt-4 space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {cards.map((c) => (
          <div key={c.title} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-sr-blue">{c.title}</div>
            {c.lines.map((l) => (
              <div key={l} className="text-[11px] text-slate-700">
                {l}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-5">
        {WORKFLOW_ACTIONS.map((a, i) => {
          const st = e.workflow[a.key];
          return (
            <button
              key={a.key}
              type="button"
              disabled={pending}
              onClick={() => executeOrder(a.key)}
              className={`rounded-lg border p-2.5 text-left transition ${
                st === "active"
                  ? "border-sr-blue bg-sr-blue text-white hover:bg-[#1858b8]"
                  : st === "done"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
              }`}
            >
              <span className="block text-[10px] opacity-70">Step {i + 1}</span>
              <span className="block text-xs font-semibold">{a.label}</span>
              <span className="block text-[10px] opacity-80">{a.sub(e)}</span>
              <span className="mt-1 block text-[10px] font-medium">{stepLabel[st]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
