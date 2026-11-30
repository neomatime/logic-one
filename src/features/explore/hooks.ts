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

export const useExploreConfig = () => useQuery({ queryKey: ["explore", "config", useViewerKey()], queryFn: r.getConfig });
export const useExplorePeople = () => useQuery({ queryKey: ["explore", "people", useViewerKey()], queryFn: r.listPeople });
export const useExploreCulture = () => useQuery({ queryKey: ["explore", "culture", useViewerKey()], queryFn: r.listCulture });
export const useExploreVacancies = () => useQuery({ queryKey: ["explore", "vacancies", useViewerKey()], queryFn: r.listVacancies });
export const useExploreNews = () => useQuery({ queryKey: ["explore", "news", useViewerKey()], queryFn: r.listNews });
export const useExploreProducts = () => useQuery({ queryKey: ["explore", "products", useViewerKey()], queryFn: r.listProducts });
export const useMyOrders = () => useQuery({ queryKey: ["explore", "orders", useViewerKey()], queryFn: r.listMyOrders });

const aw = repositories.awards;
export const useAwards = () => useQuery({ queryKey: ["explore", "awards", useViewerKey()], queryFn: aw.listAwards });
export const useAwardNominations = (awardId: string) => useQuery({ queryKey: ["explore", "award-nominations", awardId, useViewerKey()], queryFn: () => aw.listNominations(awardId) });
export const useAwardBallot = (awardId: string, enabled: boolean) => useQuery({ queryKey: ["explore", "award-ballot", awardId, useViewerKey()], queryFn: () => aw.getBallot(awardId), enabled });
export const useMyAwardVote = (awardId: string, enabled: boolean) => useQuery({ queryKey: ["explore", "award-my-vote", awardId, useViewerKey()], queryFn: () => aw.getMyVote(awardId), enabled });
export const useAwardTally = (awardId: string, enabled: boolean) => useQuery({ queryKey: ["explore", "award-tally", awardId, useViewerKey()], queryFn: () => aw.getTally(awardId), enabled });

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
    canAwards: signedIn && can("explore.awards"),
  };
}
