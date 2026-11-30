"use client";

import {
  useAssessments,
  useAssignments,
  useCertifications,
  useCompetence,
  useCourses,
  useCurrentUser,
  useDevelopmentPlans,
  useExternalTraining,
  useKpiAgreements,
  useObligations,
  useOrganisation,
  usePermissions,
  useProgress,
  useReviews,
  useRoles,
  useSnapshots,
  useUsers,
} from "@/hooks/use-data";
import { performanceIndicators } from "@/features/kpis/services/kpi-logic";
import { competenceLearnerIds, competenceScope } from "@/features/learning/services/competence";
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
  const assessments = useAssessments();
  const competence = useCompetence();
  const obligations = useObligations();
  const snapshots = useSnapshots();
  const certifications = useCertifications();
  const organisation = useOrganisation();
  // Roles decide whose competence records the viewer receives (see competenceLearnerIds).
  const roles = useRoles();
  const { can } = usePermissions();
  const { data: viewer } = useCurrentUser();
  const queries = [users, roles, agreements, reviews, plans, training, courses, assignments, progress, assessments, competence, obligations, snapshots, certifications, organisation];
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
        assessments: assessments.data!,
        competence: competence.data!,
        competenceLearnerIds: competenceLearnerIds(competenceScope(can), viewer?.id, users.data!),
        obligations: obligations.data!,
        snapshots: snapshots.data!,
        certifications: certifications.data!,
        organisation: organisation.data!,
      }
    : undefined;
  return { queries, bundle };
}
