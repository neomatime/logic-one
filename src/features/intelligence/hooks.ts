"use client";

import { useQuery } from "@tanstack/react-query";
import { repositories } from "@/lib/repositories";
import { useSessionStore } from "@/stores/session-store";

const h = repositories.intelligence;

/** Keys include the viewer, so one person's permitted data is never served to another. */
function useViewer() {
  return useSessionStore((s) => s.userId) ?? "signed-out";
}
const k = (name: string, v: string) => ["explore", "intel", name, v] as const;

export const useCapability = () => useQuery({ queryKey: k("capability", useViewer()), queryFn: h.getCapability });
export const useHubConfig = () => useQuery({ queryKey: k("config", useViewer()), queryFn: h.getConfig });
export const useBusinessData = () => useQuery({ queryKey: k("business", useViewer()), queryFn: h.getBusinessData });
export const useDashboards = () => useQuery({ queryKey: k("dashboards", useViewer()), queryFn: h.listDashboards });
export const useUserState = () => useQuery({ queryKey: k("user-state", useViewer()), queryFn: h.getUserState });
export const useReports = () => useQuery({ queryKey: k("reports", useViewer()), queryFn: h.listReports });
export const useDatasets = () => useQuery({ queryKey: k("datasets", useViewer()), queryFn: h.listDatasets });
export const useSources = () => useQuery({ queryKey: k("sources", useViewer()), queryFn: h.listSources });
export const useInsights = () => useQuery({ queryKey: k("insights", useViewer()), queryFn: h.listInsights });
export const useSchedules = () => useQuery({ queryKey: k("schedules", useViewer()), queryFn: h.listSchedules });
export const useActivity = () => useQuery({ queryKey: k("activity", useViewer()), queryFn: h.listActivity });
