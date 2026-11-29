import { addDays, differenceInCalendarDays, eachDayOfInterval, endOfDay, endOfMonth, endOfWeek, isWeekend, isWithinInterval, max as maxDate, min as minDate, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { agreementScore, currentAgreements, currentQuarter, objectiveAchievement } from "@/features/kpis/services/kpi-logic";
import type { AvailabilityPeriod, CapacityProfile, ComplianceObligation, KpiAgreement, Organisation, SupportAction, User, WorkEntry, WorkItem } from "@/types/domain";

export type PeriodKey = "week" | "fortnight" | "month";
export type WorkloadStatus = "unknown" | "available" | "healthy" | "approaching" | "over";

export const WORKLOAD_LABEL: Record<WorkloadStatus, string> = {
  unknown: "Capacity Unknown",
  available: "Available Capacity",
  healthy: "Healthy Workload",
  approaching: "Approaching Capacity",
  over: "Over Capacity",
};

export const WORKLOAD_TONE: Record<WorkloadStatus, "neutral" | "info" | "teal" | "amber" | "danger"> = {
  unknown: "neutral",
  available: "info",
  healthy: "teal",
  approaching: "amber",
  over: "danger",
};

export function periodWindow(key: PeriodKey, today = new Date()) {
  if (key === "week") return { start: startOfWeek(today, { weekStartsOn: 1 }), end: endOfWeek(today, { weekStartsOn: 1 }) };
  if (key === "fortnight") return { start: startOfDay(today), end: endOfDay(addDays(today, 13)) };
  return { start: startOfMonth(today), end: endOfMonth(today) };
}

export function workingDays(range: { start: Date; end: Date }) {
  return eachDayOfInterval(range).filter((d) => !isWeekend(d)).length;
}

/**
 * Available hours in the period: scheduled capacity minus approved leave and other
 * known commitments. Returns null when no capacity profile exists (Capacity Unknown).
 */
export function availableHours(profile: CapacityProfile | undefined, availability: AvailabilityPeriod[], range: { start: Date; end: Date }) {
  if (!profile || profile.weeklyHours <= 0) return null;
  const daily = profile.weeklyHours / 5;
  const days = workingDays(range);
  let unavailable = 0;
  for (const a of availability.filter((x) => x.userId === profile.userId && x.approved)) {
    const start = maxDate([startOfDay(new Date(a.start)), range.start]);
    const end = minDate([endOfDay(new Date(a.end)), range.end]);
    if (end < start) continue;
    unavailable += eachDayOfInterval({ start, end }).filter((d) => !isWeekend(d)).length * Math.min(a.hoursPerDay, daily);
  }
  const reserved = (profile.reservedWeeklyHours / 5) * days;
  return Math.max(0, daily * days - unavailable - reserved);
}

const ACTIVE = new Set(["not-started", "in-progress", "blocked"]);

/** Active commitments that need effort in the period (due or planned in it, or already overdue). */
export function activeCommitments(items: WorkItem[], userId: string, range: { start: Date; end: Date }) {
  return items.filter((t) => {
    if (t.userId !== userId || t.personal || !ACTIVE.has(t.status)) return false;
    const due = t.dueDate ? new Date(t.dueDate) : null;
    const planned = new Date(t.plannedDate);
    // Due (or planned) by the end of the period — includes overdue work that still needs effort.
    return due ? due <= range.end : planned <= range.end;
  });
}

export interface MemberCapacity {
  available: number | null;
  assigned: number;
  unestimated: number;
  utilisation: number | null;
  status: WorkloadStatus;
}

/**
 * Capacity Utilisation (%) = Estimated Assigned Work / Available Work Capacity × 100.
 * Unknown when capacity is missing or most commitments have no estimate. Can exceed 100%.
 */
export function memberCapacity(user: User, data: { items: WorkItem[]; profiles: CapacityProfile[]; availability: AvailabilityPeriod[] }, range: { start: Date; end: Date }, org: Pick<Organisation, "capacityHealthyMax" | "capacityApproachingMax">): MemberCapacity {
  const active = activeCommitments(data.items, user.id, range);
  const available = availableHours(data.profiles.find((p) => p.userId === user.id), data.availability, range);
  const estimated = active.filter((t) => typeof t.estimatedHours === "number");
  const assigned = estimated.reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
  const unestimated = active.length - estimated.length;
  const unknown = available === null || available === 0 || (active.length > 0 && unestimated / active.length > 0.5);
  const utilisation = unknown ? null : (assigned / available!) * 100;
  const status: WorkloadStatus =
    utilisation === null ? "unknown" : utilisation > org.capacityApproachingMax ? "over" : utilisation > org.capacityHealthyMax ? "approaching" : utilisation < 50 ? "available" : "healthy";
  return { available, assigned, unestimated, utilisation, status };
}

export interface MemberDelivery {
  due: number;
  completed: number;
  progress: number | null;
  overdue: WorkItem[];
  upcoming: WorkItem[];
  blocked: WorkItem[];
  inProgress: WorkItem[];
  completedItems: WorkItem[];
  escalations: WorkEntry[];
}

/** Delivery Progress = completed commitments / commitments due in the period. */
export function memberDelivery(userId: string, items: WorkItem[], entries: WorkEntry[], range: { start: Date; end: Date }, today = new Date()): MemberDelivery {
  const mine = items.filter((t) => t.userId === userId && !t.personal);
  const dueIn = mine.filter((t) => t.dueDate && t.status !== "cancelled" && isWithinInterval(new Date(t.dueDate), range));
  const completed = dueIn.filter((t) => t.status === "completed").length;
  return {
    due: dueIn.length,
    completed,
    progress: dueIn.length ? (completed / dueIn.length) * 100 : null,
    overdue: mine.filter((t) => ACTIVE.has(t.status) && t.dueDate && differenceInCalendarDays(new Date(t.dueDate), today) < 0),
    upcoming: mine.filter((t) => ACTIVE.has(t.status) && t.dueDate && differenceInCalendarDays(new Date(t.dueDate), today) >= 0 && differenceInCalendarDays(new Date(t.dueDate), today) <= 7),
    blocked: mine.filter((t) => t.status === "blocked"),
    inProgress: mine.filter((t) => t.status === "in-progress"),
    completedItems: mine.filter((t) => t.status === "completed" && t.completedAt && isWithinInterval(new Date(t.completedAt), range)),
    escalations: entries.filter((e) => e.userId === userId && (e.category === "escalation" || e.category === "challenge") && isWithinInterval(new Date(e.date), { start: addDays(range.start, -14), end: range.end })),
  };
}

export interface MemberKpi {
  agreement?: KpiAgreement;
  score: number | null;
  attention: { id: string; title: string; achievement: number }[];
  reviewDue: boolean;
  outstanding: boolean;
}

/** KPI view from existing agreements (no duplication of the KPI workflow). */
export function memberKpi(userId: string, agreements: KpiAgreement[]): MemberKpi {
  const agreement = currentAgreements(agreements).find((a) => a.employeeId === userId);
  if (!agreement) return { score: null, attention: [], reviewDue: false, outstanding: true };
  const signed = ["active", "final-assessment", "completed"].includes(agreement.status);
  return {
    agreement,
    score: signed ? agreementScore(agreement) : null,
    attention: agreement.status === "active" ? agreement.objectives.map((o) => ({ id: o.id, title: o.title, achievement: objectiveAchievement(o) })).filter((o) => o.achievement < 60) : [],
    reviewDue: agreement.status === "active" && !agreement.quarterlyReviews.some((r) => r.quarter === currentQuarter()),
    outstanding: !signed,
  };
}

/** Learning/compliance context — shown for support, never counted as job performance. */
export function memberObligations(userId: string, obligations: ComplianceObligation[]) {
  const open = obligations.filter((o) => o.assigneeId === userId && (o.status === "open" || o.status === "in-progress"));
  return { training: open.filter((o) => o.kind === "training").length, compliance: open.filter((o) => o.kind !== "training").length };
}

export function openSupportActions(actions: SupportAction[], employeeId: string) {
  return actions.filter((a) => a.employeeId === employeeId && a.status === "open");
}
