import type { AmountBar, Block, Slice } from "@/lib/plan-charts";
import { money } from "./HBars";

// Small, dependency-free SVG/CSS charts. They draw numbers computed in lib/plan-charts.ts and compute nothing themselves.
const COLORS = ["#2f6f5e", "#3b82a6", "#c58b2a", "#8a5fb0", "#c2526a", "#94a3b8"];

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <figure data-drill-source className="flex h-full min-h-0 flex-col rounded-lg border border-slate-200 bg-white p-2.5">
    <figcaption className="mb-1.5 text-[11px] font-semibold text-slate-700">{title}</figcaption>
    {children}
  </figure>
);

/** Donut: share of a total, with the total in the middle. */
export function Donut({ title, slices, total, selected, onSelect }: { title: string; slices: Slice[]; total: number; selected?: string; onSelect?: (s: Slice) => void }) {
  if (slices.length === 0) return null;
  const r = 36;
  const c = 2 * Math.PI * r;
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((n, x) => n + x.share * c, 0));
  return (
    <Card title={title}>
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <svg viewBox="0 0 100 100" className="aspect-square max-h-[34vh] w-1/2 min-w-[6rem] max-w-[14rem] shrink-0 -rotate-90" role="img" aria-label={title}>
          <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
          {slices.map((s, i) => {
            const len = s.share * c;
            return (
              <circle
                key={s.label}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={COLORS[i % COLORS.length]}
                strokeWidth={selected === s.label ? 18 : 14}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-starts[i]}
                className={onSelect ? "cursor-pointer" : undefined}
                onClick={() => onSelect?.(s)}
              />
            );
          })}
          <text x="50" y="50" transform="rotate(90 50 50)" textAnchor="middle" dominantBaseline="central" className="fill-slate-900 text-[14px] font-semibold">
            {money(total)}
          </text>
        </svg>
        <ul className="grid w-full min-w-0 grid-cols-2 gap-x-2 text-[11px] text-slate-600">
          {slices.map((s, i) => (
            <li key={s.label}>
              <button type="button" aria-pressed={selected === s.label} onClick={() => onSelect?.(s)} className={`flex w-full items-center justify-between gap-2 rounded px-1 py-0.5 text-left hover:bg-slate-50 ${selected === s.label ? "bg-slate-100 font-semibold" : ""}`}>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="shrink-0">{Math.round(s.share * 100)}%</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/** Funnel: centred bars that narrow with fewer deals. */
export function Funnel({ title, rows, selected, onSelect }: { title: string; rows: { stage: string; count: number; width: number }[]; selected?: string; onSelect?: (stage: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <Card title={title}>
      <ul className="flex flex-1 flex-col gap-0.5">
        {rows.map((r, i) => (
          <li key={r.stage} className="flex min-h-[18px] flex-1 items-stretch">
            <button
              type="button"
              aria-pressed={selected === r.stage}
              onClick={() => onSelect?.(r.stage)}
              className={`flex h-full items-center justify-between gap-2 rounded px-2 text-left text-[10px] text-white ${selected === r.stage ? "ring-2 ring-slate-900/60" : ""}`}
              style={{ width: `${r.width}%`, background: COLORS[i % COLORS.length], minWidth: "6.5rem" }}
            >
              <span className="truncate">{r.stage}</span>
              <span className="font-semibold">{r.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Dot plot: one dot per item on a shared amount axis, biggest at the top. */
export function DotPlot({ title, bars, selected, onSelect }: { title: string; bars: AmountBar[]; selected?: string; onSelect?: (key: string) => void }) {
  if (bars.length === 0) return null;
  const sorted = [...bars].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map((b) => b.value));
  return (
    <Card title={title}>
      <ul className="space-y-1.5">
        {sorted.map((b) => (
          <li key={b.key}>
            <button type="button" aria-pressed={selected === b.key} onClick={() => onSelect?.(b.key)} className={`block w-full rounded text-left hover:bg-slate-50 ${selected === b.key ? "bg-slate-100" : ""}`}>
            <div className="flex justify-between gap-2 text-[11px] text-slate-600">
              <span className="truncate">{b.label}</span>
              <span className="shrink-0 font-medium text-slate-800">{money(b.value)}</span>
            </div>
            <div className="relative h-3">
              <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-200" />
              <div className="absolute top-1/2 h-px bg-sr-sage" style={{ width: `${(b.value / max) * 100}%` }} />
              <span className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sr-sage ring-2 ring-white" style={{ left: `${(b.value / max) * 100}%` }} />
            </div>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Progress ring with "done of total" in the middle. */
export function Ring({ title, done, total }: { title: string; done: number; total: number }) {
  if (total === 0) return null;
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <Card title={title}>
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 80 80" className="h-16 w-16 -rotate-90" role="img" aria-label={`${done} of ${total} done`}>
          <circle cx="40" cy="40" r={r} fill="none" stroke="#f1f5f9" strokeWidth="9" />
          <circle cx="40" cy="40" r={r} fill="none" stroke="#2f6f5e" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(done / total) * c} ${c}`} />
          <text x="40" y="40" transform="rotate(90 40 40)" textAnchor="middle" dominantBaseline="central" className="fill-slate-900 text-[16px] font-semibold">
            {done}/{total}
          </text>
        </svg>
        <p className="text-[11px] text-slate-600">{done === total ? "All done for today." : `${total - done} left on today's list.`}</p>
      </div>
    </Card>
  );
}

/** Treemap: blocks sized by amount at risk; red = mostly overdue, amber = mostly quiet. */
export function Treemap({ title, blocks, selected, onSelect }: { title: string; blocks: Block[]; selected?: string; onSelect?: (name: string) => void }) {
  if (blocks.length === 0) return null;
  return (
    <Card title={title}>
      <ul className="flex flex-1 flex-wrap content-stretch gap-1">
        {blocks.map((b) => (
          <li key={b.name} className="flex" style={{ flex: `${Math.max(1, Math.round(b.share * 100))} 1 ${Math.max(4.5, b.share * 14)}rem` }}>
            <button
              type="button"
              aria-pressed={selected === b.name}
              onClick={() => onSelect?.(b.name)}
              title={`${b.name}: ${money(b.atRisk)} at risk`}
              className={`flex min-h-10 min-w-[4.5rem] flex-1 flex-col justify-between rounded p-1.5 text-left text-[10px] text-white ${b.tone === "overdue" ? "bg-red-500" : "bg-amber-500"} ${selected === b.name ? "ring-2 ring-slate-900/70" : ""}`}
            >
              <span className="w-full truncate font-medium">{b.name}</span>
              <span className="font-semibold">{money(b.atRisk)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-1 flex gap-3 text-[10px] text-slate-500">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-red-500" />mostly overdue</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-amber-500" />mostly no activity</span>
      </p>
    </Card>
  );
}

/** Half-circle gauge: how much of the open amount is at risk. */
export function Gauge({ title, share, atRisk, open, selected, onSelect }: { title: string; share: number; atRisk: number; open: number; selected?: boolean; onSelect?: () => void }) {
  if (open === 0) return null;
  const len = Math.PI * 40;
  return (
    <Card title={title}>
      <button type="button" aria-pressed={selected} onClick={onSelect} className={`flex w-full items-center gap-3 rounded text-left hover:bg-slate-50 ${selected ? "bg-slate-100" : ""}`}>
        <svg viewBox="0 0 100 56" className="h-16 w-28 shrink-0" role="img" aria-label={`${Math.round(share * 100)}% of open amount at risk`}>
          <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="#f1f5f9" strokeWidth="10" strokeLinecap="round" />
          <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke={share > 0.4 ? "#ef4444" : share > 0.2 ? "#f59e0b" : "#2f6f5e"} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${share * len} ${len}`} />
          <text x="50" y="46" textAnchor="middle" className="fill-slate-900 text-[16px] font-semibold">{Math.round(share * 100)}%</text>
        </svg>
        <p className="text-[11px] text-slate-600">{money(atRisk)} of {money(open)} open amount sits in overdue or quiet deals. Click to list them.</p>
      </button>
    </Card>
  );
}
