// Plan Your Day charts: the numbers come from the records in code, never from the model.
import { ACTION_THRESHOLDS, amountOf, openDeals } from "./live-data";
import type { ContextRecord } from "./schemas";

const dayNumber = (iso: string): number => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;

export interface AccountRisk {
  name: string;
  deals: number;
  amount: number;
  atRisk: number;
  overdue: number;
  stale: number;
}

/** Accounts with at least one overdue or inactive open deal, biggest amount at risk first. `today` is YYYY-MM-DD. */
export function accountRisks(records: ContextRecord[], today: string, top = 8): AccountRisk[] {
  const t = dayNumber(today);
  const byAccount = new Map<string, AccountRisk>();
  for (const d of openDeals(records)) {
    if (!d.accountName) continue;
    const a = byAccount.get(d.accountName) ?? { name: d.accountName, deals: 0, amount: 0, atRisk: 0, overdue: 0, stale: 0 };
    const amount = amountOf(d) ?? 0;
    const overdue = Boolean(d.closeDate && dayNumber(d.closeDate) < t);
    const stale = !d.lastActivity || dayNumber(d.lastActivity) < t - ACTION_THRESHOLDS.staleDays;
    a.deals += 1;
    a.amount += amount;
    if (overdue) a.overdue += 1;
    if (stale) a.stale += 1;
    if (overdue || stale) a.atRisk += amount;
    byAccount.set(d.accountName, a);
  }
  return [...byAccount.values()]
    .filter((a) => a.overdue + a.stale > 0)
    .sort((a, b) => b.atRisk - a.atRisk || a.name.localeCompare(b.name))
    .slice(0, top);
}

export interface AmountBar {
  key: string;
  label: string;
  value: number;
}

/** Amount per plan item that links to a real record. Items without a record or amount are left out, not guessed. */
export function amountBars(items: { label: string; recordId?: string }[], records: ContextRecord[]): AmountBar[] {
  return items.flatMap((it) => {
    const r = it.recordId ? records.find((x) => x.id === it.recordId) : undefined;
    const value = r ? amountOf(r) : null;
    return value && it.recordId ? [{ key: it.recordId, label: it.label, value }] : [];
  });
}

export const taskProgress = (total: number, done: number[]) => ({ total, done: done.filter((i) => i < total).length });
