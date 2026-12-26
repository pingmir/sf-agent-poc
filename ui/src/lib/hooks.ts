"use client";

// TanStack Query bindings. Demo Mode needs no special casing here: the BFF routes serve fixtures.
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiError, fetchInit, searchRecords, streamReason, uploadFile } from "./api-client";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function useInit() {
  return useQuery({
    queryKey: ["workspace-init"],
    queryFn: () => fetchInit(),
    staleTime: 60_000,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 1,
  });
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
