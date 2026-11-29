"use client";

import { useMemo } from "react";
import { useAnnualReviews, useKpiAgreements, useWorkLinks } from "@/hooks/use-data";
import { lockedRecordIds } from "../services/work-logic";

/** Ids of records locked because they support a completed agreement or submitted review. */
export function useLockedIds() {
  const links = useWorkLinks();
  const agreements = useKpiAgreements();
  const reviews = useAnnualReviews();
  return useMemo(() => lockedRecordIds(links.data ?? [], agreements.data ?? [], reviews.data ?? []), [links.data, agreements.data, reviews.data]);
}
