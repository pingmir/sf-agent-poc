export const money = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`);

export interface Bar {
  key: string;
  label: string;
  value: number;
  note?: string;
}

/** Horizontal bars for a quick read of where the money is. Draws the numbers it is given; computes nothing. */
export function HBars({ title, bars, tone = "bg-sr-sage" }: { title: string; bars: Bar[]; tone?: string }) {
  if (bars.length === 0) return null;
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-2.5">
      <figcaption className="mb-1.5 text-[11px] font-semibold text-slate-700">{title}</figcaption>
      <ul className="space-y-1.5">
        {bars.map((b) => (
          <li key={b.key}>
            <div className="flex justify-between gap-2 text-[11px] text-slate-600">
              <span className="truncate">{b.label}</span>
              <span className="shrink-0">
                {money(b.value)}
                {b.note ? ` · ${b.note}` : ""}
              </span>
            </div>
            <div className="h-2 rounded bg-slate-100">
              <div className={`h-2 rounded ${tone}`} style={{ width: `${Math.max(2, (b.value / max) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function ProgressBar({ title, done, total }: { title: string; done: number; total: number }) {
  if (total === 0) return null;
  return (
    <figure className="rounded-lg border border-slate-200 bg-white p-2.5">
      <figcaption className="mb-1 flex justify-between text-[11px] font-semibold text-slate-700">
        <span>{title}</span>
        <span>
          {done} of {total} done
        </span>
      </figcaption>
      <div className="h-2 rounded bg-slate-100">
        <div className="h-2 rounded bg-sr-sage" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </figure>
  );
}
