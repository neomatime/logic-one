"use client";

import { useQuery } from "@tanstack/react-query";
import { useAwards, useExplorePeople, useExploreVacancies } from "@/features/explore/hooks";
import { useAssessments, useAssignments, useCertifications, useCompetence, useCourses, useCurrentUser, useExternalTraining, useKpiAgreements, useProgress, useUsers, useWorkAchievements } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { useSessionStore } from "@/stores/session-store";
import type { JourneySources } from "./services/journey-model";

const j = repositories.journey;

export const journeyKeys = {
  all: ["journey"] as const,
  profile: (u: string) => ["journey", "profile", u] as const,
  items: (u: string) => ["journey", "items", u] as const,
  areas: (u: string) => ["journey", "areas", u] as const,
  portfolio: (u: string) => ["journey", "portfolio", u] as const,
  employment: (u: string) => ["journey", "employment", u] as const,
};

function useMe() {
  return useSessionStore((s) => s.userId) ?? "signed-out";
}

export const useJourneyProfile = () => useQuery({ queryKey: journeyKeys.profile(useMe()), queryFn: j.getProfile });
export const useJourneyItems = () => useQuery({ queryKey: journeyKeys.items(useMe()), queryFn: j.listItems });
export const useDevelopmentAreas = () => useQuery({ queryKey: journeyKeys.areas(useMe()), queryFn: j.listAreas });
export const usePortfolio = () => useQuery({ queryKey: journeyKeys.portfolio(useMe()), queryFn: j.listPortfolio });
export const useEmployment = () => useQuery({ queryKey: journeyKeys.employment(useMe()), queryFn: j.listEmployment });

/**
 * Every source My Journey reads, loaded together. `sources` is null until all are ready,
 * so figures never flash from partial data.
 */
export function useJourneySources() {
  const user = useCurrentUser();
  const profile = useJourneyProfile();
  const items = useJourneyItems();
  const areas = useDevelopmentAreas();
  const portfolio = usePortfolio();
  const employment = useEmployment();
  const achievements = useWorkAchievements();
  const certifications = useCertifications();
  const competence = useCompetence();
  const courses = useCourses();
  const external = useExternalTraining();
  const agreements = useKpiAgreements();
  const awards = useAwards();
  const people = useExplorePeople();
  const users = useUsers();
  const assignments = useAssignments();
  const progress = useProgress();
  const assessments = useAssessments();
  const vacancies = useExploreVacancies();

  const queries = [profile, items, areas, portfolio, employment, achievements, certifications, competence, courses, external, agreements, users, assignments, progress, assessments];
  const pending = !user.data || queries.some((q) => q.isPending);
  const error = queries.find((q) => q.error)?.error ?? null;
  const userId = user.data?.id ?? "";
  const personProfile = (people.data ?? []).find((p) => p.userId === userId) ?? null;

  const sources: JourneySources | null = pending
    ? null
    : {
        userId,
        profileId: personProfile?.id ?? null,
        now: new Date(),
        items: items.data ?? [],
        areas: areas.data ?? [],
        portfolio: portfolio.data ?? [],
        employment: employment.data ?? [],
        achievements: achievements.data ?? [],
        certifications: certifications.data ?? [],
        competence: competence.data ?? [],
        courses: courses.data ?? [],
        externalTraining: external.data ?? [],
        agreements: agreements.data ?? [],
        awards: awards.data ?? [],
      };

  return {
    sources,
    pending,
    error,
    retry: () => queries.forEach((q) => q.error && q.refetch()),
    user: user.data,
    profile: profile.data,
    personProfile,
    users: users.data ?? [],
    assignments: (assignments.data ?? []).filter((a) => a.userId === userId),
    progress: (progress.data ?? []).filter((p) => p.userId === userId),
    assessments: assessments.data ?? [],
    vacancies: (vacancies.data ?? []).filter((v) => v.status === "published"),
  };
}
