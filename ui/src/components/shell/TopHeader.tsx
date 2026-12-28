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
    <header className="flex h-16 shrink-0 items-center justify-between bg-sr-coral px-4 text-sr-navy">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight">
          <Rocket className="h-7 w-7 text-sr-navy" aria-hidden />
          Sales Rocket
        </div>
        <nav aria-label="Breadcrumb" className="hidden truncate text-base font-semibold text-sr-navy/80 md:block">
          Agent Console <span className="mx-1 text-sr-navy/50">&gt;</span> Playbooks{" "}
          <span className="mx-1 text-sr-navy/50">&gt;</span>
          <span className="font-bold text-sr-navy">{activePlaybook}</span>
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-2 rounded-full bg-white/40 px-3.5 py-1.5 text-sm font-semibold sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden />
          {orgBadge}
        </span>
        <button type="button" aria-label="Notifications" className="rounded p-1.5 hover:bg-white/30">
          <Bell className="h-6 w-6" aria-hidden />
        </button>
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="flex h-10 w-10 items-center justify-center rounded-full bg-sr-navy text-sm font-bold text-white"
          >
            {initials(userName)}
          </span>
          {signedOut ? (
            /* eslint-disable-next-line @next/next/no-html-link-for-pages -- Auth.js endpoint needs a full-page navigation */
            <a href="/api/auth/signin?callbackUrl=/" className="rounded bg-white/40 px-3 py-1.5 text-sm font-semibold hover:bg-white/60">
              Sign in with Salesforce
            </a>
          ) : (
            <span className="hidden text-base font-bold sm:block">{userName}</span>
          )}
        </div>
      </div>
    </header>
  );
}
