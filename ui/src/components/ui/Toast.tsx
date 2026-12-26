"use client";

import { useEffect } from "react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function Toast() {
  const toast = useWorkspaceStore((s) => s.toast);
  const clear = useWorkspaceStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clear, 3500);
    return () => clearTimeout(t);
  }, [toast, clear]);

  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 max-w-md -translate-x-1/2 rounded-lg bg-sr-navy px-4 py-2.5 text-xs font-medium text-white shadow-lg"
    >
      {toast}
    </div>
  );
}
