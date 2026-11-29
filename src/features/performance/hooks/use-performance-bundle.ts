"use client";

import {
  useAssignments,
  useCertifications,
  useCourses,
  useDevelopmentPlans,
  useExternalTraining,
  useKpiAgreements,
  useObligations,
  useOrganisation,
  useProgress,
  useReviews,
  useSnapshots,
  useUsers,
} from "@/hooks/use-data";
import { performanceIndicators } from "@/features/kpis/services/kpi-logic";
import type { PerformanceBundle } from "../services/metrics";

/** Loads every record the performance metrics are derived from. */
export function usePerformanceBundle() {
  const users = useUsers();
  const agreements = useKpiAgreements();
  const reviews = useReviews();
  const plans = useDevelopmentPlans();
  const training = useExternalTraining();
  const courses = useCourses();
  const assignments = useAssignments();
  const progress = useProgress();
  const obligations = useObligations();
  const snapshots = useSnapshots();
  const certifications = useCertifications();
  const organisation = useOrganisation();
  const queries = [users, agreements, reviews, plans, training, courses, assignments, progress, obligations, snapshots, certifications, organisation];
  const ready = queries.every((q) => q.isSuccess);
  const bundle: PerformanceBundle | undefined = ready
    ? {
        users: users.data!,
        kpis: performanceIndicators(agreements.data!),
        agreements: agreements.data!,
        reviews: reviews.data!,
        plans: plans.data!,
        training: training.data!,
        courses: courses.data!,
        assignments: assignments.data!,
        progress: progress.data!,
        obligations: obligations.data!,
        snapshots: snapshots.data!,
        certifications: certifications.data!,
        organisation: organisation.data!,
      }
    : undefined;
  return { queries, bundle };
}
