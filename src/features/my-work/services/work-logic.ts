import { addDays, endOfDay, endOfMonth, endOfQuarter, endOfWeek, endOfYear, isWithinInterval, startOfDay, startOfMonth, startOfQuarter, startOfWeek, startOfYear } from "date-fns";
import type {
  AnnualReview,
  EvidenceAttachment,
  EvidenceRef,
  ID,
  KpiAgreement,
  TaskStatus,
  WorkAchievement,
  WorkEntry,
  WorkEntryCategory,
  WorkItem,
  WorkKpiLink,
  WorkRecordType,
} from "@/types/domain";

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  "not-started": "Not Started",
  "in-progress": "In Progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ENTRY_CATEGORY_LABEL: Record<WorkEntryCategory, string> = {
  "completed-work": "Completed work",
  progress: "Progress update",
  contribution: "Project contribution",
  deliverable: "Deliverable",
  meeting: "Meeting & outcome",
  challenge: "Challenge / blocker",
  escalation: "Escalation",
  improvement: "Process improvement",
  context: "Context / explanation",
};

export type PlannerView = "today" | "week" | "month";

/** Date window for a planner view. Views filter the same task records; nothing is duplicated. */
export function viewRange(view: PlannerView, today = new Date()) {
  if (view === "today") return { start: startOfDay(today), end: endOfDay(today) };
  if (view === "week") return { start: startOfWeek(today, { weekStartsOn: 1 }), end: endOfWeek(today, { weekStartsOn: 1 }) };
  return { start: startOfMonth(today), end: endOfMonth(today) };
}

/** A task shows in a view when it is planned or due inside the window. */
export function tasksInView(items: WorkItem[], view: PlannerView, today = new Date()) {
  const range = viewRange(view, today);
  return items.filter((t) => {
    const planned = isWithinInterval(new Date(t.plannedDate), range);
    const due = t.dueDate ? isWithinInterval(new Date(t.dueDate), range) : false;
    return planned || due;
  });
}

/** Unfinished tasks planned before today: candidates for "carry forward". */
export function overdueUnfinished(items: WorkItem[], today = new Date()) {
  const start = startOfDay(today);
  return items.filter((t) => (t.status === "not-started" || t.status === "in-progress" || t.status === "blocked") && new Date(t.plannedDate) < start);
}

export type HistoryPeriod = "week" | "month" | "quarter" | "year" | "custom";

export function periodRange(period: HistoryPeriod, today = new Date(), custom?: { from?: string; to?: string }) {
  switch (period) {
    case "week":
      return { start: startOfWeek(today, { weekStartsOn: 1 }), end: endOfWeek(today, { weekStartsOn: 1 }) };
    case "month":
      return { start: startOfMonth(today), end: endOfMonth(today) };
    case "quarter":
      return { start: startOfQuarter(today), end: endOfQuarter(today) };
    case "year":
      return { start: startOfYear(today), end: endOfYear(today) };
    default:
      return { start: custom?.from ? startOfDay(new Date(custom.from)) : new Date(0), end: custom?.to ? endOfDay(new Date(custom.to)) : addDays(today, 3650) };
  }
}

/**
 * Records are locked once they support a completed KPI agreement or a submitted
 * annual review. Locked records accept appended corrections but are never overwritten.
 */
export function lockedRecordIds(links: WorkKpiLink[], agreements: Pick<KpiAgreement, "id" | "status">[], reviews: Pick<AnnualReview, "status" | "objectives" | "achievements" | "deliverables" | "challenges">[]) {
  const closed = new Set(agreements.filter((a) => a.status === "completed" || a.status === "archived").map((a) => a.id));
  const ids = new Set(links.filter((l) => closed.has(l.agreementId)).map((l) => l.recordId));
  for (const r of reviews.filter((x) => x.status === "submitted")) {
    for (const ref of [...r.objectives.flatMap((o) => o.records), ...r.achievements, ...r.deliverables, ...r.challenges]) ids.add(ref.recordId);
  }
  return ids;
}

export function linksFor(links: WorkKpiLink[], recordType: WorkRecordType, recordId: ID) {
  return links.filter((l) => l.recordType === recordType && l.recordId === recordId);
}

/* Evidence ---------------------------------------------------------------- */

export interface WorkData {
  items: WorkItem[];
  entries: WorkEntry[];
  achievements: WorkAchievement[];
  links: WorkKpiLink[];
  attachments: EvidenceAttachment[];
}

const CHALLENGE: WorkEntryCategory[] = ["challenge", "escalation"];
const DELIVERABLE: WorkEntryCategory[] = ["deliverable", "completed-work"];

export function taskRef(t: WorkItem): EvidenceRef {
  return { recordType: "task", recordId: t.id, title: t.title, date: t.completedAt ?? t.plannedDate, source: "employee", category: TASK_STATUS_LABEL[t.status] };
}
export function entryRef(e: WorkEntry): EvidenceRef {
  return { recordType: "entry", recordId: e.id, title: e.title, date: e.date, source: "employee", category: ENTRY_CATEGORY_LABEL[e.category] };
}
export function achievementRef(a: WorkAchievement): EvidenceRef {
  return { recordType: "achievement", recordId: a.id, title: a.title, date: a.date, source: "employee", category: "Achievement" };
}

/**
 * Privacy rule: only the employee sees all their own records. Anyone else sees
 * records linked to the agreement plus documented blockers and escalations — never
 * personal notes or unrelated work.
 */
export function visibleWork(data: WorkData, employeeId: ID, viewerId: ID, agreementId: ID): WorkData {
  const own = viewerId === employeeId;
  const linkedIds = new Set(data.links.filter((l) => l.agreementId === agreementId).map((l) => l.recordId));
  const items = data.items.filter((t) => t.userId === employeeId && !t.personal && (own || linkedIds.has(t.id) || t.status === "blocked"));
  const entries = data.entries.filter((e) => e.userId === employeeId && (own || linkedIds.has(e.id) || CHALLENGE.includes(e.category)));
  const achievements = data.achievements.filter((a) => a.userId === employeeId && (own || linkedIds.has(a.id)));
  const ids = new Set([...items, ...entries, ...achievements].map((r) => r.id));
  return {
    items,
    entries,
    achievements,
    links: data.links.filter((l) => ids.has(l.recordId)),
    attachments: data.attachments.filter((x) => ids.has(x.recordId)),
  };
}

export interface ObjectiveEvidence {
  objectiveId: ID;
  title: string;
  records: (EvidenceRef & { attachments: EvidenceAttachment[]; description: string })[];
}

/** Organises an employee's work for the review period by KPI objective. */
export function evidenceByObjective(agreement: KpiAgreement, data: WorkData, range: { start: Date; end: Date }) {
  const inRange = (iso: string) => isWithinInterval(new Date(iso), range);
  const describe = (type: WorkRecordType, id: ID) => {
    if (type === "task") {
      const t = data.items.find((x) => x.id === id);
      return t ? { ref: taskRef(t), description: t.blocker ? `Blocker: ${t.blocker}` : t.description } : null;
    }
    if (type === "entry") {
      const e = data.entries.find((x) => x.id === id);
      return e ? { ref: entryRef(e), description: e.description } : null;
    }
    const a = data.achievements.find((x) => x.id === id);
    return a ? { ref: achievementRef(a), description: `${a.description} Impact: ${a.impact}` } : null;
  };
  const objectives: ObjectiveEvidence[] = agreement.objectives.map((o) => ({
    objectiveId: o.id,
    title: o.title,
    records: data.links
      .filter((l) => l.agreementId === agreement.id && l.objectiveId === o.id)
      .map((l) => describe(l.recordType, l.recordId))
      .filter((x): x is NonNullable<typeof x> => !!x && inRange(x.ref.date))
      .map(({ ref, description }) => ({ ...ref, description, attachments: data.attachments.filter((x) => x.recordId === ref.recordId) }))
      .sort((a, b) => b.date.localeCompare(a.date)),
  }));
  const challenges = [
    ...data.items.filter((t) => t.status === "blocked" && inRange(t.plannedDate)).map(taskRef),
    ...data.entries.filter((e) => CHALLENGE.includes(e.category) && inRange(e.date)).map(entryRef),
  ];
  const deliverables = [
    ...data.items.filter((t) => t.status === "completed" && t.completedAt && inRange(t.completedAt)).map(taskRef),
    ...data.entries.filter((e) => DELIVERABLE.includes(e.category) && inRange(e.date)).map(entryRef),
  ];
  const achievements = data.achievements.filter((a) => inRange(a.date)).map(achievementRef);
  const context = data.entries.filter((e) => e.category === "context" && inRange(e.date)).map(entryRef);
  return { objectives, challenges, deliverables, achievements, context };
}

/**
 * Deterministic annual review draft: aggregates signed objectives, linked work,
 * achievements, deliverables and challenges. Never assigns ratings.
 */
export function buildAnnualReview(agreement: KpiAgreement, data: WorkData): Omit<AnnualReview, "id" | "createdAt" | "updatedAt" | "generatedAt" | "status" | "submittedAt" | "employeeComments" | "omittedEvidence"> {
  const range = { start: new Date(agreement.periodStart), end: new Date(agreement.periodEnd) };
  const ev = evidenceByObjective(agreement, data, range);
  return {
    agreementId: agreement.id,
    employeeId: agreement.employeeId,
    managerId: agreement.managerId,
    periodStart: agreement.periodStart,
    periodEnd: agreement.periodEnd,
    objectives: agreement.objectives.map((o) => {
      const progress: EvidenceRef[] = o.progressUpdates.map((p) => ({ recordType: "progress", recordId: p.id, title: `Progress recorded: ${p.value} ${o.unit} — ${p.comment}`, date: p.at, source: "employee", category: "Progress update" }));
      const reviews: EvidenceRef[] = agreement.quarterlyReviews.map((r) => {
        const rating = r.ratings.find((x) => x.objectiveId === o.id)?.rating;
        return { recordType: "progress", recordId: r.id, title: `${r.quarter} manager review${rating ? `: ${rating}/5` : ""} — ${r.feedback}`, date: r.reviewedAt, source: "manager", category: "Quarterly review" };
      });
      return {
        objectiveId: o.id,
        title: o.title,
        weight: o.weight,
        target: o.target,
        actual: o.actual,
        unit: o.unit,
        criteria: o.criteria,
        records: [...(ev.objectives.find((x) => x.objectiveId === o.id)?.records.map(({ attachments: _a, description: _d, ...ref }) => ref) ?? []), ...progress, ...reviews].sort((a, b) => a.date.localeCompare(b.date)),
      };
    }),
    achievements: ev.achievements,
    deliverables: ev.deliverables,
    challenges: ev.challenges,
    attachments: data.attachments
      .filter((x) => [...ev.achievements, ...ev.deliverables, ...ev.challenges, ...ev.objectives.flatMap((o) => o.records)].some((r) => r.recordId === x.recordId))
      .map((x) => ({ name: x.name, recordId: x.recordId, kind: x.kind, url: x.url })),
  };
}

/**
 * Context for the optional Work Management & Accountability component. These are
 * descriptive signals for the manager's judgement — deliberately not a score, and
 * never a basis for automatic penalties (leave, outages and low volume are normal).
 */
export function accountabilityContext(data: WorkData, range: { start: Date; end: Date }) {
  const inRange = (iso: string) => isWithinInterval(new Date(iso), range);
  const items = data.items.filter((t) => inRange(t.plannedDate));
  return {
    plannedCommitments: items.length,
    commitmentsClosed: items.filter((t) => t.status === "completed" || t.status === "cancelled").length,
    blockersCommunicated: items.filter((t) => t.blocker).length + data.entries.filter((e) => (e.category === "challenge" || e.category === "escalation") && inRange(e.date)).length,
    progressUpdates: data.entries.filter((e) => e.category === "progress" && inRange(e.date)).length,
    recordsWithEvidence: new Set(data.attachments.map((x) => x.recordId)).size,
  };
}
