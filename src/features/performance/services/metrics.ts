import { complianceScore, domainScores } from "@/features/compliance/services/selectors";
import { teamLearningStats, userLearningScore, type LearningCompetenceData } from "@/features/learning/services/selectors";
import { daysUntil } from "@/lib/dates";
import { average } from "@/lib/utils";
import type {
  Assessment,
  Certification,
  CompetenceRecord,
  ComplianceObligation,
  Course,
  DevelopmentPlan,
  ExternalTraining,
  FocusArea,
  KPI,
  KpiAgreement,
  LearningAssignment,
  LearningProgress,
  Organisation,
  PerformanceReview,
  PerformanceSnapshot,
  User,
} from "@/types/domain";

export interface PerformanceBundle {
  users: User[];
  /** Indicators derived from KPI agreements (see features/kpis). */
  kpis: KPI[];
  agreements: KpiAgreement[];
  reviews: PerformanceReview[];
  plans: DevelopmentPlan[];
  training: ExternalTraining[];
  courses: Course[];
  assignments: LearningAssignment[];
  progress: LearningProgress[];
  /** Quizzes and final tests, so learning completion follows course competence. */
  assessments: Assessment[];
  /** Competence records the viewer may see; a course with a final test counts as completed only when competent. */
  competence: CompetenceRecord[];
  /**
   * The learners whose records `competence` covers (see competenceLearnerIds); undefined
   * means everyone. Learners outside it are read from progress (completedAt), so the
   * organisation-wide numbers don't depend on whose records the viewer can see.
   */
  competenceLearnerIds?: ReadonlySet<string>;
  obligations: ComplianceObligation[];
  snapshots: PerformanceSnapshot[];
  certifications: Certification[];
  organisation: Organisation;
}

/** The bundle's competence data in the shape the learning selectors take. */
export function learningCompetence(b: PerformanceBundle, today = new Date()): LearningCompetenceData {
  return { assessments: b.assessments, competence: b.competence, now: today, learnerIds: b.competenceLearnerIds };
}

export const FOCUS_AREAS: FocusArea[] = ["Objectives", "Delivery & Execution", "Collaboration", "Capability Growth", "Value & Impact"];

/** Achievement against target, capped at 100%. */
export function kpiAchievement(kpi: Pick<KPI, "actual" | "target">): number {
  if (kpi.target <= 0) return 0;
  return Math.min(100, (kpi.actual / kpi.target) * 100);
}

export function averageKpiAchievement(kpis: KPI[]): number {
  const active = kpis.filter((k) => k.status === "active");
  return active.length === 0 ? 0 : average(active.map(kpiAchievement));
}

export function planProgress(plan: DevelopmentPlan): number {
  if (plan.goals.length === 0) return 0;
  return (plan.goals.filter((g) => g.done).length / plan.goals.length) * 100;
}

/** A plan is adhered to when it is approved and none of the owner's external milestones are overdue. */
export function planAdherence(plans: DevelopmentPlan[], training: ExternalTraining[], today = new Date()): number {
  const active = plans.filter((p) => p.status === "active");
  if (active.length === 0) return 100;
  const ok = active.filter((p) => {
    if (p.stage === "define-goals") return false;
    const overdue = training
      .filter((t) => t.userId === p.userId && t.status === "in-progress")
      .some((t) => t.milestones.some((m) => !m.done && daysUntil(m.dueDate, today) < 0));
    return !overdue;
  });
  return (ok.length / active.length) * 100;
}

export interface IndividualScore {
  user: User;
  kpi: number;
  learning: number;
  compliance: number;
  development: number;
  overall: number;
}

export function individualScores(b: PerformanceBundle, today = new Date()): IndividualScore[] {
  return b.users
    .filter((u) => u.status === "active")
    .map((user) => {
      const kpi = averageKpiAchievement(b.kpis.filter((k) => k.userId === user.id));
      const learning = userLearningScore(user.id, b.courses, b.assignments, b.progress, learningCompetence(b, today));
      const compliance = complianceScore(b.obligations.filter((o) => o.assigneeId === user.id), today);
      const plan = b.plans.find((p) => p.userId === user.id && p.status === "active");
      const development = plan ? planProgress(plan) : 0;
      const overall = kpi * 0.5 + learning * 0.2 + compliance * 0.2 + development * 0.1;
      return { user, kpi, learning, compliance, development, overall };
    });
}

export function distribution(scores: IndividualScore[]) {
  const bands = [
    { label: "High Performers (≥ 95%)", test: (v: number) => v >= 95 },
    { label: "On Track (90% – 94%)", test: (v: number) => v >= 90 && v < 95 },
    { label: "Developing (80% – 89%)", test: (v: number) => v >= 80 && v < 90 },
    { label: "At Risk (< 80%)", test: (v: number) => v < 80 },
  ];
  const n = scores.length || 1;
  return bands.map((b) => ({ label: b.label, value: (scores.filter((s) => b.test(s.overall)).length / n) * 100 }));
}

export function focusAreaScores(kpis: KPI[]) {
  return FOCUS_AREAS.map((area) => ({ label: area, value: averageKpiAchievement(kpis.filter((k) => k.focusArea === area)) }));
}

export function externalLearningBudget(b: PerformanceBundle, today = new Date()) {
  const yearAgo = new Date(today);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const utilised = b.training
    .filter((t) => t.status !== "withdrawn" && t.status !== "planned" && new Date(t.startDate) >= yearAgo)
    .reduce((sum, t) => sum + t.cost, 0);
  const allocated = b.organisation.externalLearningBudget;
  return { allocated, utilised, available: Math.max(0, allocated - utilised), percent: allocated ? (utilised / allocated) * 100 : 0 };
}

export interface TeamMetrics {
  overall: number;
  learningCompletion: number;
  compliance: number;
  teamEffectiveness: number;
  strategicEnablement: number;
  objectives: number;
  capabilityGrowth: number;
  developmentAdherence: number;
  certificationCompletion: number;
  activeExternalPlans: number;
  certificationsInProgress: number;
  academicProgrammes: number;
  completedThisPeriod: number;
  scores: IndividualScore[];
  learning: ReturnType<typeof teamLearningStats>;
  domains: ReturnType<typeof domainScores>;
}

export function teamMetrics(b: PerformanceBundle, today = new Date()): TeamMetrics {
  const scores = individualScores(b, today);
  const learning = teamLearningStats(b.courses, b.assignments, b.progress, learningCompetence(b, today));
  const compliance = complianceScore(b.obligations, today);
  const focus = focusAreaScores(b.kpis);
  const byArea = Object.fromEntries(focus.map((f) => [f.label, f.value])) as Record<FocusArea, number>;
  const yearAgo = new Date(today);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const external = b.training.filter((t) => t.status === "in-progress");
  const certTracks = b.training.filter((t) => t.type === "Certification" && t.status !== "withdrawn");
  return {
    overall: average(scores.map((s) => s.overall)),
    learningCompletion: learning.completionRate,
    compliance,
    teamEffectiveness: average([byArea.Collaboration, byArea["Delivery & Execution"]]),
    strategicEnablement: average([byArea["Value & Impact"], byArea.Objectives]),
    objectives: byArea.Objectives,
    capabilityGrowth: byArea["Capability Growth"],
    developmentAdherence: planAdherence(b.plans, b.training, today),
    certificationCompletion: certTracks.length ? average(certTracks.map((t) => t.progress)) : 0,
    activeExternalPlans: external.length,
    certificationsInProgress: external.filter((t) => t.type === "Certification").length,
    academicProgrammes: external.filter((t) => t.type === "Academic").length,
    completedThisPeriod: b.training.filter((t) => t.status === "completed" && t.completedAt && new Date(t.completedAt) >= yearAgo).length,
    scores,
    learning,
    domains: domainScores(b.obligations, today),
  };
}

/** Historical snapshots followed by the live value for the current period. */
export function trendSeries(snapshots: PerformanceSnapshot[], granularity: "week" | "month", field: "overall" | "learning" | "compliance" | "development", live: number) {
  const history = snapshots.filter((s) => s.granularity === granularity).sort((a, b) => a.periodStart.localeCompare(b.periodStart));
  const label = (d: Date, i: number) => (granularity === "week" ? `W${i + 1}` : d.toLocaleString("en-ZA", { month: "short" }));
  const points = history.map((s, i) => ({ label: label(new Date(s.periodStart), i), value: s[field] }));
  points.push({ label: granularity === "week" ? `W${history.length + 1}` : new Date().toLocaleString("en-ZA", { month: "short" }), value: live });
  return points;
}

export function previousValue(snapshots: PerformanceSnapshot[], granularity: "week" | "month", field: "overall" | "learning" | "compliance" | "development") {
  const history = snapshots.filter((s) => s.granularity === granularity).sort((a, b) => a.periodStart.localeCompare(b.periodStart));
  const first = history[0];
  return first ? first[field] : undefined;
}
