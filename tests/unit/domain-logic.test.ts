import { describe, expect, it } from "vitest";
import { createSeedData, CURRENT_USER_ID } from "@/data/seeds";
import { complianceScore, isOnTrack, myComplianceSummary, policyAckState } from "@/features/compliance/services/selectors";
import { myLearning, summariseCourse, teamLearningStats } from "@/features/learning/services/selectors";
import { performanceIndicators } from "@/features/kpis/services/kpi-logic";
import { externalLearningBudget, kpiAchievement, teamMetrics } from "@/features/performance/services/metrics";
import { dueStatus, nextAnniversary, previousAnniversary } from "@/lib/dates";
import { toCsv } from "@/lib/utils";
import type { ComplianceObligation } from "@/types/domain";

const today = new Date(2026, 10, 29, 10);

describe("dates", () => {
  it("finds the next and previous employment anniversary", () => {
    const start = new Date(2022, 11, 11);
    expect(nextAnniversary(start, today).toDateString()).toBe(new Date(2026, 11, 11).toDateString());
    expect(previousAnniversary(start, today).toDateString()).toBe(new Date(2025, 11, 11).toDateString());
    const passed = new Date(2020, 0, 5);
    expect(nextAnniversary(passed, today).getFullYear()).toBe(2027);
  });

  it("labels due dates", () => {
    expect(dueStatus(new Date(2026, 10, 29, 17), today)).toMatchObject({ label: "Due Today", tone: "today" });
    expect(dueStatus(new Date(2026, 11, 4), today)).toMatchObject({ label: "Due in 5 days", tone: "soon" });
    expect(dueStatus(new Date(2026, 10, 26), today)).toMatchObject({ label: "Overdue by 3 days", tone: "overdue" });
  });
});

describe("compliance selectors", () => {
  const base: Omit<ComplianceObligation, "id" | "status" | "dueDate"> = {
    title: "t", description: "d", kind: "task", domain: "Regulatory", assigneeId: "u", assignedBy: "a", createdAt: "", updatedAt: "",
  };
  it("scores obligations that are completed or not yet overdue", () => {
    const list: ComplianceObligation[] = [
      { ...base, id: "1", status: "completed", dueDate: "2026-01-01T00:00:00Z" },
      { ...base, id: "2", status: "open", dueDate: "2026-12-30T00:00:00Z" },
      { ...base, id: "3", status: "open", dueDate: "2026-11-01T00:00:00Z" },
      { ...base, id: "4", status: "withdrawn", dueDate: "2026-11-01T00:00:00Z" },
    ];
    expect(isOnTrack(list[2]!, today)).toBe(false);
    expect(complianceScore(list, today)).toBeCloseTo(66.67, 1);
  });

  it("derives the overview compliance summary from seed records", () => {
    const seed = createSeedData(today);
    const infosec = seed.policies.find((p) => p.id === "pol-infosec")!;
    expect(policyAckState(infosec, seed.acknowledgements, CURRENT_USER_ID)).toBe("pending");
    const summary = myComplianceSummary(CURRENT_USER_ID, seed.policies, seed.acknowledgements, seed.declarations, seed.obligations, today);
    expect(summary.map((s) => s.key)).toEqual(["acks", "declaration", "training", "coc"]);
    expect(summary[0]!.status).toBe("1 pending");
    expect(summary[3]!.status).toBe("Acknowledged");
    expect(summary[2]!.status).toBe("Due in 5 days");
  });
});

describe("learning selectors", () => {
  const seed = createSeedData(today);
  it("summarises course progress from completed lessons", () => {
    const infosec = seed.courses.find((c) => c.id === "c-infosec")!;
    const p = seed.learningProgress.find((x) => x.userId === CURRENT_USER_ID && x.courseId === "c-infosec");
    expect(summariseCourse(infosec, p)).toMatchObject({ percent: 100, status: "completed" });
    expect(summariseCourse(infosec, undefined)).toMatchObject({ percent: 0, status: "not-started" });
  });

  it("builds the learner's list from assignments and progress", () => {
    const items = myLearning(CURRENT_USER_ID, seed.courses, seed.learningAssignments, seed.learningProgress);
    expect(items.length).toBe(8);
    const unison = items.find((i) => i.course.id === "c-unison")!;
    expect(unison.summary.currentModule?.title).toBe("Module 3: Managing Opportunities");
    const stats = teamLearningStats(seed.courses, seed.learningAssignments, seed.learningProgress);
    expect(stats.completed + stats.inProgress + stats.notStarted).toBe(stats.total);
  });
});

describe("performance metrics", () => {
  it("caps KPI achievement at 100%", () => {
    expect(kpiAchievement({ actual: 120, target: 100 })).toBe(100);
    expect(kpiAchievement({ actual: 45, target: 90 })).toBe(50);
  });

  it("derives team metrics from records", () => {
    const seed = createSeedData(today);
    const bundle = {
      users: seed.users, kpis: performanceIndicators(seed.kpiAgreements), agreements: seed.kpiAgreements, reviews: seed.reviews, plans: seed.developmentPlans, training: seed.externalTraining, courses: seed.courses,
      assignments: seed.learningAssignments, progress: seed.learningProgress, assessments: seed.assessments, competence: seed.competenceRecords, obligations: seed.obligations, snapshots: seed.snapshots,
      certifications: seed.certifications, organisation: seed.organisation[0]!,
    };
    const m = teamMetrics(bundle, today);
    expect(m.activeExternalPlans).toBe(16);
    expect(m.academicProgrammes).toBe(4);
    for (const v of [m.overall, m.learningCompletion, m.compliance, m.developmentAdherence]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    const budget = externalLearningBudget(bundle, today);
    expect(budget.allocated).toBe(500000);
    expect(budget.available).toBe(budget.allocated - budget.utilised);
  });
});

describe("csv export", () => {
  it("escapes commas and quotes", () => {
    expect(toCsv([{ a: 'x, "y"', b: 2 }])).toBe('a,b\n"x, ""y""",2');
  });
});
