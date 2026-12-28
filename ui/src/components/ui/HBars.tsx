/** Compact dollar format for chart labels. (The old bar-list charts that lived here are no longer used.) */
export const money = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`);
