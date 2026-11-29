import type { KPI, KpiAgreement, KpiAgreementStatus, KpiObjective } from "@/types/domain";

/** Statuses where the agreement content can still be edited (it has not been signed). */
export const EDITABLE: KpiAgreementStatus[] = ["draft", "amendment-requested"];
/** Statuses that represent a signed, locked agreement. */
export const SIGNED: KpiAgreementStatus[] = ["active", "final-assessment", "completed", "archived"];
export const HISTORY_STATUSES: KpiAgreementStatus[] = ["completed", "archived", "withdrawn"];

export const STATUS_LABEL: Record<KpiAgreementStatus, string> = {
  draft: "Draft",
  "pending-employee": "Awaiting employee",
  "amendment-requested": "Amendment requested",
  "pending-manager": "Awaiting manager",
  active: "Active",
  "final-assessment": "Final assessment",
  completed: "Completed",
  withdrawn: "Withdrawn",
  archived: "Archived",
};

export const STATUS_TONE: Record<KpiAgreementStatus, "neutral" | "amber" | "info" | "teal" | "success" | "danger"> = {
  draft: "neutral",
  "pending-employee": "amber",
  "amendment-requested": "danger",
  "pending-manager": "amber",
  active: "teal",
  "final-assessment": "info",
  completed: "success",
  withdrawn: "neutral",
  archived: "neutral",
};

export function weightTotal(objectives: Pick<KpiObjective, "weight">[]) {
  return objectives.reduce((sum, o) => sum + (Number(o.weight) || 0), 0);
}

export function objectiveAchievement(o: Pick<KpiObjective, "actual" | "target">) {
  if (o.target <= 0) return 0;
  return Math.min(100, (o.actual / o.target) * 100);
}

/**
 * Weighted score for an agreement. Completed agreements use the manager's final
 * ratings (1–5 mapped to 0–100%); otherwise progress against targets.
 */
export function agreementScore(a: KpiAgreement): number {
  const total = weightTotal(a.objectives) || 1;
  const final = a.status === "completed" ? a.finalAssessment?.managerRatings : undefined;
  return (
    a.objectives.reduce((sum, o) => {
      const rating = final?.find((r) => r.objectiveId === o.id)?.rating;
      const value = rating !== undefined ? (rating / 5) * 100 : objectiveAchievement(o);
      return sum + value * o.weight;
    }, 0) / total
  );
}

/** Who must act next, for the Approvals view. */
export function nextAction(a: KpiAgreement): { party: "employee" | "manager" | null; label: string } {
  const fa = a.finalAssessment;
  switch (a.status) {
    case "draft":
      return { party: "manager", label: "Complete and send to employee" };
    case "pending-employee":
      return { party: "employee", label: "Review and sign" };
    case "amendment-requested":
      return { party: "manager", label: "Respond to amendment request" };
    case "pending-manager":
      return { party: "manager", label: "Countersign and approve" };
    case "final-assessment":
      if (!fa?.selfSubmittedAt) return { party: "employee", label: "Complete self-assessment" };
      if (!fa.managerSubmittedAt) return { party: "manager", label: "Provide final ratings" };
      if (!a.attestations.some((x) => x.kind === "final-assessment" && x.role === "manager")) return { party: "manager", label: "Acknowledge final results" };
      return { party: "employee", label: "Acknowledge final results" };
    default:
      return { party: null, label: "" };
  }
}

export function currentQuarter(date = new Date()) {
  return `Q${Math.floor(date.getMonth() / 3) + 1}` as "Q1" | "Q2" | "Q3" | "Q4";
}

/** The agreement that counts for the current cycle (latest non-withdrawn per employee). */
export function currentAgreements(agreements: KpiAgreement[]) {
  const byUser = new Map<string, KpiAgreement>();
  for (const a of agreements.filter((x) => x.status !== "withdrawn")) {
    const prev = byUser.get(a.employeeId);
    if (!prev || a.cycle > prev.cycle) byUser.set(a.employeeId, a);
  }
  return [...byUser.values()];
}

/**
 * Feeds the Performance module. Signed agreements in the current cycle become KPI
 * indicators; completed agreements contribute their final ratings.
 */
export function performanceIndicators(agreements: KpiAgreement[]): KPI[] {
  return currentAgreements(agreements)
    .filter((a) => SIGNED.includes(a.status))
    .flatMap((a) =>
      a.objectives.map((o) => {
        const rating = a.status === "completed" ? a.finalAssessment?.managerRatings.find((r) => r.objectiveId === o.id)?.rating : undefined;
        return {
          id: o.id,
          userId: a.employeeId,
          title: o.title,
          focusArea: o.focusArea,
          target: o.target,
          actual: rating !== undefined ? (rating / 5) * o.target : o.actual,
          unit: o.unit,
          period: a.cycle,
          status: "active" as const,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        };
      }),
    );
}
