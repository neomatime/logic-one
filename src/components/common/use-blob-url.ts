"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { repositories } from "@/lib/repositories";

/** Object URL for an uploaded image blob. `pending` stays true until the blob is known. */
export function useBlobUrl(blobId: string | null | undefined) {
  const id = blobId ?? null;
  const blob = useQuery({
    queryKey: ["explore", "image", id],
    queryFn: async () => (await repositories.explore.getImage(id!)) ?? null,
    enabled: !!id,
    staleTime: Infinity,
  });
  const url = useMemo(() => (blob.data ? URL.createObjectURL(blob.data) : undefined), [blob.data]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return { url, pending: !!id && blob.isPending };
}
