"use client";

import { ApiError } from "@/lib/api-client";
import { isDemoMode } from "@/lib/config";
import { useInit } from "@/lib/hooks";
import { SIGN_IN_URL, lightningListUrl, lightningRecordUrl } from "@/lib/salesforce/links";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

/**
 * Salesforce deep link. Live mode: sign in if needed, then open the record (or its list) in Lightning.
 * Demo Mode and sample data never leave the app; they explain what would open.
 */
export function SfLink({
  label,
  object,
  id,
  className = "",
}: {
  label: string;
  object?: string;
  id?: string;
  className?: string;
}) {
  const showToast = useWorkspaceStore((s) => s.showToast);
  const init = useInit();

  function onClick(e: React.MouseEvent) {
    e.stopPropagation();
    const target = label.replace(/^Open /, "").replace(/ ↗$/, "");
    if (isDemoMode) {
      showToast(`Demo Mode: would open ${target} in Salesforce Lightning.`);
      return;
    }
    if (init.error instanceof ApiError && init.error.status === 401) {
      window.location.assign(SIGN_IN_URL);
      return;
    }
    const instanceUrl = init.data?.instanceUrl;
    const url = object ? (lightningRecordUrl(instanceUrl, object, id) ?? (id ? null : lightningListUrl(instanceUrl, object))) : null;
    if (!url) {
      showToast(instanceUrl ? "This item is sample data, so there is no Salesforce record to open." : "Salesforce is still loading. Try again in a moment.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <button type="button" onClick={onClick} className={`text-[11px] font-medium text-sr-blue hover:underline ${className}`}>
      {label}
    </button>
  );
}
