"use client";

import { useQuery } from "@tanstack/react-query";
import { usePermissions } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { useSessionStore } from "@/stores/session-store";

const r = repositories.explore;

/** Keys include the viewer so cached public results never leak into employee views (and vice versa). */
function useViewerKey() {
  return useSessionStore((s) => s.userId) ?? "public";
}

export const useExploreConfig = () => useQuery({ queryKey: ["explore", "config"], queryFn: r.getConfig });
export const useExplorePeople = () => useQuery({ queryKey: ["explore", "people", useViewerKey()], queryFn: r.listPeople });
export const useExploreCulture = () => useQuery({ queryKey: ["explore", "culture", useViewerKey()], queryFn: r.listCulture });
export const useExploreVacancies = () => useQuery({ queryKey: ["explore", "vacancies", useViewerKey()], queryFn: r.listVacancies });
export const useExploreNews = () => useQuery({ queryKey: ["explore", "news", useViewerKey()], queryFn: r.listNews });
export const useExploreProducts = () => useQuery({ queryKey: ["explore", "products", useViewerKey()], queryFn: r.listProducts });
export const useMyOrders = () => useQuery({ queryKey: ["explore", "orders", useViewerKey()], queryFn: r.listMyOrders });

/** Visibility level for the current viewer. Administration is permission-based (demo only; backend enforces). */
export function useExploreAccess() {
  const userId = useSessionStore((s) => s.userId);
  const { can } = usePermissions();
  const signedIn = !!userId;
  return {
    signedIn,
    userId,
    canContent: signedIn && can("explore.content"),
    canCareers: signedIn && can("explore.careers"),
    canShop: signedIn && can("explore.shop"),
    canConfigure: signedIn && can("explore.configure"),
  };
}
