import type { AmountBar, Block, Slice } from "@/lib/plan-charts";
import { money } from "./HBars";

// Small, dependency-free SVG/CSS charts. They draw numbers computed in lib/plan-charts.ts and compute nothing themselves.
const COLORS = ["#2f6f5e", "#3b82a6", "#c58b2a", "#8a5fb0", "#c2526a", "#94a3b8"];

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <figure data-drill-source className="flex h-full flex-col rounded-lg border border-slate-200 bg-white p-2.5">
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
      <div className="flex flex-col items-center gap-2">
        <svg viewBox="0 0 100 100" className="aspect-square w-36 shrink-0 -rotate-90" role="img" aria-label={title}>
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
      <ul className="space-y-1">
        {rows.map((r, i) => (
          <li key={r.stage}>
            <button
              type="button"
              aria-pressed={selected === r.stage}
              onClick={() => onSelect?.(r.stage)}
              className={`flex h-[22px] items-center justify-between gap-2 rounded px-2 text-left text-[11px] text-white ${selected === r.stage ? "ring-2 ring-slate-900/60" : ""}`}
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

/** Pie of amount per deal. Each wedge and legend row is clickable; the deal number sits on a light-grey badge. */
export function Pie({ title, bars, selected, onSelect }: { title: string; bars: AmountBar[]; selected?: string; onSelect?: (key: string) => void }) {
  const total = bars.reduce((n, b) => n + b.value, 0);
  if (bars.length === 0 || total <= 0) return null;
  const R = 46;
  const point = (a: number) => `${50 + R * Math.cos(a)} ${50 + R * Math.sin(a)}`;
  const angles = bars.map((_, i) => bars.slice(0, i).reduce((n, x) => n + (x.value / total) * 2 * Math.PI, -Math.PI / 2));
  const num = (b: AmountBar) => b.label.replace(/^SR Deal /, "");
  return (
    <Card title={title}>
      <div className="flex flex-col items-start gap-3">
        <svg viewBox="0 0 100 100" className="aspect-square w-full max-w-[9rem] shrink-0 self-center" role="img" aria-label={title}>
          {bars.map((b, i) => {
            const sweep = (b.value / total) * 2 * Math.PI;
            const color = COLORS[i % COLORS.length];
            const common = {
              fill: color,
              stroke: "#fff",
              strokeWidth: selected === b.key ? 3 : 1,
              className: onSelect ? "cursor-pointer" : undefined,
              onClick: () => onSelect?.(b.key),
            };
            if (bars.length === 1) return <circle key={b.key} cx="50" cy="50" r={R} {...common} />;
            const a0 = angles[i];
            return <path key={b.key} d={`M50 50 L${point(a0)} A${R} ${R} 0 ${sweep > Math.PI ? 1 : 0} 1 ${point(a0 + sweep)} Z`} {...common} />;
          })}
        </svg>
        <ul className="grid w-full min-w-0 grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-2 gap-y-0.5 text-xs text-slate-600">
          {bars.map((b, i) => (
            <li key={b.key}>
              <button
                type="button"
                aria-pressed={selected === b.key}
                title={`${b.label}: ${money(b.value)}`}
                onClick={() => onSelect?.(b.key)}
                className={`flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left hover:bg-slate-50 ${selected === b.key ? "bg-slate-100 font-semibold" : ""}`}
              >
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="min-w-0 truncate rounded bg-slate-200 px-1.5 text-[11px] font-semibold text-slate-700">{num(b)}</span>
                  <span className="shrink-0 text-xs font-semibold text-slate-800">{money(b.value)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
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
      <ul className="flex flex-wrap gap-1">
        {blocks.map((b) => (
          <li key={b.name} className="flex" style={{ flex: `${Math.max(1, Math.round(b.share * 100))} 1 ${Math.max(4.5, b.share * 14)}rem` }}>
            <button
              type="button"
              aria-pressed={selected === b.name}
              onClick={() => onSelect?.(b.name)}
              title={`${b.name}: ${money(b.atRisk)} at risk`}
              className={`flex h-[4.5rem] min-w-[4.5rem] flex-1 flex-col justify-between rounded p-1.5 text-left text-xs text-white ${b.tone === "overdue" ? "bg-red-500" : "bg-amber-500"} ${selected === b.name ? "ring-2 ring-slate-900/70" : ""}`}
            >
              <span className="w-full truncate text-xs font-semibold leading-tight">{b.name}</span>
              <span className="text-sm font-bold">{money(b.atRisk)}</span>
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

export interface Tile {
  key: string;
  label: string;
  value: number;
  note?: string;
  warn?: boolean;
}

/** Proportional tiles (one per item, width by value). Used for amount by close month. */
export function Tiles({ title, items, selected, onSelect }: { title: string; items: Tile[]; selected?: string; onSelect?: (key: string) => void }) {
  const total = items.reduce((n, i) => n + i.value, 0);
  if (items.length === 0 || total <= 0) return null;
  return (
    <Card title={title}>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <li key={i.key} className="flex" style={{ flex: `${Math.max(1, Math.round((i.value / total) * 100))} 1 6rem` }}>
            <button
              type="button"
              aria-pressed={selected === i.key}
              title={`${i.label}: ${money(i.value)}${i.note ? `, ${i.note}` : ""}`}
              onClick={() => onSelect?.(i.key)}
              className={`flex h-24 w-full flex-col justify-between rounded-lg p-2 text-left text-white ${i.warn ? "bg-red-500" : "bg-sr-sage"} ${selected === i.key ? "ring-2 ring-slate-900/70" : "opacity-90 hover:opacity-100"}`}
            >
              <span className="text-xs font-semibold">{i.label}</span>
              <span>
                <span className="block text-base font-bold">{money(i.value)}</span>
                {i.note && <span className="block text-[10px] opacity-90">{i.note}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
