"use client";

/**
 * Shared data hooks. Every hook reads through `repositories`, never through a
 * mock adapter directly, so a future HTTP adapter needs no UI changes.
 */
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { repositories } from "@/lib/repositories";
import { useSessionStore } from "@/stores/session-store";
import type { Permission } from "@/types/domain";

export const keys = {
  folders: ["documents", "folders"],
  documents: ["documents", "records"],
  courses: ["learning", "courses"],
  assessments: ["learning", "assessments"],
  assignments: ["learning", "assignments"],
  progress: ["learning", "progress"],
  sessions: ["learning", "sessions"],
  certifications: ["learning", "certifications"],
  competence: ["learning", "competence"],
  policies: ["compliance", "policies"],
  acknowledgements: ["compliance", "acknowledgements"],
  declarations: ["compliance", "declarations"],
  obligations: ["compliance", "obligations"],
  complianceAssessments: ["compliance", "assessments"],
  incidents: ["compliance", "incidents"],
  complianceEvents: ["compliance", "events"],
  kpiAgreements: ["kpis", "agreements"],
  kpiTemplates: ["kpis", "templates"],
  workItems: ["work", "items"],
  workEntries: ["work", "entries"],
  workAchievements: ["work", "achievements"],
  workLinks: ["work", "links"],
  workAttachments: ["work", "attachments"],
  workAudit: ["work", "audit"],
  annualReviews: ["work", "annual-reviews"],
  reviews: ["performance", "reviews"],
  plans: ["performance", "plans"],
  externalTraining: ["performance", "external-training"],
  funding: ["performance", "funding"],
  snapshots: ["performance", "snapshots"],
  reports: ["performance", "reports"],
  organisation: ["organisation", "settings"],
  users: ["organisation", "users"],
  roles: ["organisation", "roles"],
  departments: ["organisation", "departments"],
  integrations: ["organisation", "integrations"],
  notifications: ["system", "notifications"],
  preferences: ["system", "preferences"],
  audit: ["system", "audit"],
} as const satisfies Record<string, QueryKey>;

const r = repositories;

export const useFolders = () => useQuery({ queryKey: keys.folders, queryFn: r.documents.listFolders });
export const useDocuments = () => useQuery({ queryKey: keys.documents, queryFn: r.documents.listDocuments });
export const useCourses = () => useQuery({ queryKey: keys.courses, queryFn: r.learning.listCourses });
export const useAssessments = () => useQuery({ queryKey: keys.assessments, queryFn: r.learning.listAssessments });
export const useAssignments = () => useQuery({ queryKey: keys.assignments, queryFn: r.learning.listAssignments });
export const useProgress = () => useQuery({ queryKey: keys.progress, queryFn: r.learning.listProgress });
export const useTrainingSessions = () => useQuery({ queryKey: keys.sessions, queryFn: r.learning.listSessions });
export const useCertifications = () => useQuery({ queryKey: keys.certifications, queryFn: r.learning.listCertifications });
export const useCompetence = () => useQuery({ queryKey: keys.competence, queryFn: r.learning.listCompetence });
export const usePolicies = () => useQuery({ queryKey: keys.policies, queryFn: r.compliance.listPolicies });
export const useAcknowledgements = () => useQuery({ queryKey: keys.acknowledgements, queryFn: r.compliance.listAcknowledgements });
export const useDeclarations = () => useQuery({ queryKey: keys.declarations, queryFn: r.compliance.listDeclarations });
export const useObligations = () => useQuery({ queryKey: keys.obligations, queryFn: r.compliance.listObligations });
export const useComplianceAssessments = () => useQuery({ queryKey: keys.complianceAssessments, queryFn: r.compliance.listAssessments });
export const useIncidents = () => useQuery({ queryKey: keys.incidents, queryFn: r.compliance.listIncidents });
export const useComplianceEvents = () => useQuery({ queryKey: keys.complianceEvents, queryFn: r.compliance.listEvents });
export const useKpiAgreements = () => useQuery({ queryKey: keys.kpiAgreements, queryFn: r.kpis.listAgreements });
export const useKpiTemplates = () => useQuery({ queryKey: keys.kpiTemplates, queryFn: r.kpis.listTemplates });
export const useWorkItems = () => useQuery({ queryKey: keys.workItems, queryFn: r.work.listItems });
export const useWorkEntries = () => useQuery({ queryKey: keys.workEntries, queryFn: r.work.listEntries });
export const useWorkAchievements = () => useQuery({ queryKey: keys.workAchievements, queryFn: r.work.listAchievements });
export const useWorkLinks = () => useQuery({ queryKey: keys.workLinks, queryFn: r.work.listLinks });
export const useWorkAttachments = () => useQuery({ queryKey: keys.workAttachments, queryFn: r.work.listAttachments });
export const useWorkAudit = () => useQuery({ queryKey: keys.workAudit, queryFn: r.work.listAudit });
export const useAgreementWork = (agreementId: string) => useQuery({ queryKey: ["work", "agreement", agreementId], queryFn: () => r.evidence.getAgreementWork(agreementId) });
export const useTeamSnapshot = () => useQuery({ queryKey: ["work", "team"], queryFn: r.team.getTeamSnapshot });
export const useAnnualReviews = () => useQuery({ queryKey: keys.annualReviews, queryFn: r.evidence.listAnnualReviews });
export const useReviews = () => useQuery({ queryKey: keys.reviews, queryFn: r.performance.listReviews });
export const useDevelopmentPlans = () => useQuery({ queryKey: keys.plans, queryFn: r.performance.listDevelopmentPlans });
export const useExternalTraining = () => useQuery({ queryKey: keys.externalTraining, queryFn: r.performance.listExternalTraining });
export const useFundingRequests = () => useQuery({ queryKey: keys.funding, queryFn: r.performance.listFundingRequests });
export const useSnapshots = () => useQuery({ queryKey: keys.snapshots, queryFn: r.performance.listSnapshots });
export const useSavedReports = () => useQuery({ queryKey: keys.reports, queryFn: r.performance.listSavedReports });
export const useOrganisation = () => useQuery({ queryKey: keys.organisation, queryFn: r.organisation.getOrganisation });
export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: r.organisation.listUsers });
export const useRoles = () => useQuery({ queryKey: keys.roles, queryFn: r.organisation.listRoles });
export const useDepartments = () => useQuery({ queryKey: keys.departments, queryFn: r.organisation.listDepartments });
export const useIntegrations = () => useQuery({ queryKey: keys.integrations, queryFn: r.organisation.listIntegrations });
export const useNotifications = () => useQuery({ queryKey: keys.notifications, queryFn: r.system.listNotifications });
export const usePreferences = () => useQuery({ queryKey: keys.preferences, queryFn: r.system.getPreferences });
export const useAuditEvents = () => useQuery({ queryKey: keys.audit, queryFn: r.system.listAuditEvents });

export function useCurrentUser() {
  const userId = useSessionStore((s) => s.userId);
  const users = useUsers();
  return { ...users, data: users.data?.find((u) => u.id === userId) };
}

/** Demo permission check. Real access control must be enforced by the backend. */
export function usePermissions() {
  const userId = useSessionStore((s) => s.userId);
  const users = useUsers();
  const roles = useRoles();
  const roleKey = users.data?.find((u) => u.id === userId)?.roleKey;
  const role = roles.data?.find((r) => r.key === roleKey);
  const permissions = new Set<Permission>(role?.permissions ?? []);
  return { role, roleKey, can: (p: Permission) => permissions.has(p), loading: roles.isLoading || users.isLoading };
}

type Domain = "documents" | "learning" | "compliance" | "performance" | "kpis" | "work" | "journey" | "organisation" | "system" | "explore";

/**
 * Standard mutation: shows a pending state through `isPending`, invalidates the
 * affected domains (plus the audit log) and reports success or failure.
 */
export function useAppMutation<TVars, TResult>(options: {
  mutationFn: (vars: TVars) => Promise<TResult>;
  invalidate: Domain[];
  success?: string | ((result: TResult, vars: TVars) => string);
  onSuccess?: (result: TResult, vars: TVars) => void;
}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: options.mutationFn,
    onSuccess: async (result, vars) => {
      await Promise.all([...options.invalidate, "system"].map((domain) => client.invalidateQueries({ queryKey: [domain] })));
      if (options.success) toast.success(typeof options.success === "function" ? options.success(result, vars) : options.success);
      options.onSuccess?.(result, vars);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    },
  });
}
