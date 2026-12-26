"use client";

import { useWorkspaceStore } from "@/store/useWorkspaceStore";

/** Demo stand-in for a Lightning deep link: announces the target, opens nothing. */
export function SfLink({ label, className = "" }: { label: string; className?: string }) {
  const showToast = useWorkspaceStore((s) => s.showToast);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        showToast(`Demo Mode: would open ${label.replace(/^Open /, "").replace(/ ↗$/, "")} in Salesforce Lightning.`);
      }}
      className={`text-[11px] font-medium text-sr-blue hover:underline ${className}`}
    >
      {label}
    </button>
  );
}
