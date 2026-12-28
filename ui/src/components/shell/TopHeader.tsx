import { Bell, Rocket } from "lucide-react";
import { ORG_BADGE } from "@/lib/mock-data";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function TopHeader({
  activePlaybook,
  userName,
  signedOut = false,
  orgBadge = ORG_BADGE,
}: {
  activePlaybook: string;
  userName: string;
  signedOut?: boolean;
  orgBadge?: string;
}) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between bg-sr-coral px-4 text-sr-navy">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-2 font-semibold">
          <Rocket className="h-4 w-4 text-sr-navy" aria-hidden />
          Sales Rocket
        </div>
        <nav aria-label="Breadcrumb" className="hidden truncate text-xs text-sr-navy/80 md:block">
          Agent Console <span className="mx-1 text-sr-navy/50">&gt;</span> Playbooks{" "}
          <span className="mx-1 text-sr-navy/50">&gt;</span>
          <span className="font-semibold text-sr-navy">{activePlaybook}</span>
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-1.5 rounded-full bg-white/40 px-2.5 py-1 text-[11px] font-medium sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden />
          {orgBadge}
        </span>
        <button type="button" aria-label="Notifications" className="rounded p-1.5 hover:bg-white/30">
          <Bell className="h-4 w-4" aria-hidden />
        </button>
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="flex h-7 w-7 items-center justify-center rounded-full bg-sr-navy text-[11px] font-semibold text-white"
          >
            {initials(userName)}
          </span>
          {signedOut ? (
            /* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js endpoint needs a full-page navigation */
            <a href="/api/auth/signin?callbackUrl=/" className="rounded bg-white/40 px-2 py-1 text-xs hover:bg-white/60">
              Sign in with Salesforce
            </a>
          ) : (
            <span className="hidden text-xs sm:block">{userName}</span>
          )}
        </div>
      </div>
    </header>
  );
}
