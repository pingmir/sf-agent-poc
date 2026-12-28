"use client";

// TanStack Query bindings. Demo Mode needs no special casing here: the BFF routes serve fixtures.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { logActivity } from "./activity";
import { isDemoMode } from "./config";
import type { WorkflowKey } from "./types";
import { ApiError, postQuickCreate, fetchInit, fetchPlan, runOrderCommand, searchRecords, streamReason, uploadFile } from "./api-client";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function useInit() {
  return useQuery({
    queryKey: ["workspace-init"],
    queryFn: () => fetchInit(),
    staleTime: 60_000,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 1,
  });
}

/** The AI plan, fetched after init so a slow model never delays the counts. Only in live mode. */
export function usePlan(enabled: boolean) {
  return useQuery({ queryKey: ["workspace-plan"], queryFn: () => fetchPlan(), enabled, staleTime: 60_000, retry: false });
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useSearch(term: string) {
  const t = term.trim();
  return useQuery({
    queryKey: ["sf-search", t],
    queryFn: () => searchRecords(t),
    enabled: t.length >= 2,
    staleTime: 30_000,
  });
}

export function useCreateRecord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof postQuickCreate>[0]) => postQuickCreate(input),
    // Related Records and the lookup dropdowns read from the init query: refetch so the new record appears.
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspace-init"] }),
  });
}

export function useOrderCommand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof runOrderCommand>[0]) => runOrderCommand(input),
    // Success changes the record; a 409 means it changed under us. Either way, reload the fresh state.
    onSettled: () => qc.invalidateQueries({ queryKey: ["workspace-init"] }),
  });
}

/**
 * Order Management buttons. Demo Mode runs the local fixture flow. Live mode sends the step to Salesforce for the
 * pinned Opportunity (Generate Quote) or Quote (other steps), after an explicit confirmation, with an Idempotency-Key
 * and the record's SystemModstamp. A 409 refreshes the record (the mutation reloads the init query).
 */
export function useExecuteOrder() {
  const cmd = useOrderCommand();
  const init = useInit();
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  function run(action: WorkflowKey) {
    const s = useWorkspaceStore.getState();
    if (isDemoMode) return s.executeOrder(action);
    if (action === "seeStatus") return s.showToast("Order status lives in Salesforce: use Open Order in Related Records.");
    const type = action === "generateQuote" ? "Opportunity" : "Quote";
    const rec = init.data?.records.find((r) => r.type === type && s.pinnedRecordIds.includes(r.id));
    if (!rec?.modstamp) return s.showToast(`Pin a ${type} from Related Records first.`);
    if (!window.confirm(`Run "${action}" on ${type} "${rec.name}" in Salesforce?`)) return;
    logActivity("click", `You confirmed "${action}" on ${type} "${rec.name}"; sending it to Salesforce`);
    const sig = `${action}:${rec.id}:${rec.modstamp}`;
    if (attempt.current?.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() };
    cmd.mutate(
      { action, recordId: rec.id, systemModstamp: rec.modstamp, idempotencyKey: attempt.current.key, confirmed: true },
      {
        onSuccess: (r) => {
          attempt.current = null;
          logActivity("click", `Order step "${action}" completed in Salesforce for ${rec.name}`, r.message ?? "");
          s.showToast(r.message ?? "Order step completed in Salesforce.");
        },
        onError: (e) => {
          logActivity("error", `Order step "${action}" failed: ${e instanceof Error ? e.message : "unknown error"}`);
          s.showToast(e instanceof Error ? e.message : "The order step failed.");
        },
      },
    );
  }
  return { run, pending: cmd.isPending };
}

export function useUploadFile() {
  return useMutation({ mutationFn: (input: Parameters<typeof uploadFile>[0]) => uploadFile(input) });
}

export function useRunAgent() {
  return useMutation({
    mutationFn: async () => {
      const s = useWorkspaceStore.getState();
      s.beginReasoning();
      await streamReason(
        {
          prompt: s.prompt,
          attachedRecordIds: s.pinnedRecordIds,
          includeSalesforceData: s.includeSfData,
          activePlaybookId: s.activePlaybookId ?? undefined,
        },
        (frame) => useWorkspaceStore.getState().applyFrame(frame),
      );
    },
    onError: (e) => useWorkspaceStore.getState().showToast(e instanceof Error ? e.message : "The AI request failed."),
    onSettled: () => useWorkspaceStore.setState({ reasoning: false, nbsFresh: true }),
  });
}
