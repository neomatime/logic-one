/**
 * My Journey derives everything from records that already exist ("capture once, use everywhere").
 * Nothing here is stored: every figure, chart and timeline entry is calculated from the sources below.
 */
import type {
  AchievementCategory,
  Certification,
  CompetenceRecord,
  Course,
  DevelopmentArea,
  EmploymentRecord,
  ExternalTraining,
  JourneyItem,
  KpiAgreement,
  PortfolioEntry,
  SkillLevel,
  WorkAchievement,
} from "@/types/domain";
import type { Award } from "@/types/explore";

export const SKILL_LEVELS: Record<SkillLevel, { label: string; meaning: string }> = {
  1: { label: "Awareness", meaning: "Understands the basics and the vocabulary." },
  2: { label: "Foundation", meaning: "Can do routine work with guidance." },
  3: { label: "Practitioner", meaning: "Works independently and reliably." },
  4: { label: "Advanced", meaning: "Handles complex situations and guides others." },
  5: { label: "Expert", meaning: "Sets direction and is sought out by others." },
};

export const SKILL_BASIS_LABEL = { "self-assessed": "Self-assessed", "manager-confirmed": "Confirmed by manager", certified: "Certified" } as const;

export const CATEGORY_LABEL: Record<AchievementCategory, string> = {
  performance: "Performance",
  projects: "Projects & Delivery",
  people: "People & Leadership",
  learning: "Learning & Development",
  other: "Other",
};
export const CATEGORY_ORDER: AchievementCategory[] = ["performance", "projects", "people", "learning", "other"];

/** Where a record came from. Organisation-verified records are never editable in My Journey. */
export type Origin = "self" | "verified";

export interface Qualification {
  id: string;
  title: string;
  issuer: string;
  date: string;
  expiresAt?: string | null;
  kind: "certification" | "course" | "programme";
  origin: Origin;
  source: string;
  href?: string;
}

export interface AchievementView {
  id: string;
  title: string;
  description: string;
  date: string;
  category: AchievementCategory;
  kind: "achievement" | "award" | "kpi" | "qualification";
  origin: Origin;
  source: string;
  href?: string;
  /** The editable record behind a self-recorded achievement. */
  record?: WorkAchievement;
}

export type TimelineCategory = "career" | "qualification" | "achievement" | "recognition" | "project" | "contribution" | "milestone";
export const TIMELINE_LABEL: Record<TimelineCategory, string> = {
  career: "Career",
  qualification: "Qualification",
  achievement: "Achievement",
  recognition: "Recognition",
  project: "Project",
  contribution: "Contribution",
  milestone: "Milestone",
};

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  description?: string | null;
  category: TimelineCategory;
  origin: Origin;
  /** The editable personal milestone behind a timeline entry, if any. */
  item?: JourneyItem;
}

export interface JourneySources {
  userId: string;
  profileId?: string | null;
  now: Date;
  items: JourneyItem[];
  areas: DevelopmentArea[];
  portfolio: PortfolioEntry[];
  employment: EmploymentRecord[];
  achievements: WorkAchievement[];
  certifications: Certification[];
  competence: CompetenceRecord[];
  courses: Course[];
  externalTraining: ExternalTraining[];
  agreements: KpiAgreement[];
  awards: Award[];
}

const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date);

/* Roadmap ------------------------------------------------------------------------------ */

export function milestones(items: JourneyItem[]) {
  return items.filter((i) => i.type === "milestone").sort((a, b) => a.targetDate.localeCompare(b.targetDate));
}

export interface RoadmapProgress {
  completed: number;
  total: number;
  percent: number;
  status: "not-started" | "on-track" | "behind" | "complete" | "empty";
  overdue: number;
}

/** Progress counts milestones only; nothing here feeds a performance score. */
export function roadmapProgress(items: JourneyItem[], now: Date): RoadmapProgress {
  const list = milestones(items);
  const completed = list.filter((m) => m.status === "completed").length;
  const overdue = list.filter((m) => m.status !== "completed" && new Date(m.targetDate) < now).length;
  const total = list.length;
  const status = !total ? "empty" : completed === total ? "complete" : overdue ? "behind" : completed === 0 && !list.some((m) => m.status === "in-progress") ? "not-started" : "on-track";
  return { completed, total, percent: total ? Math.round((completed / total) * 100) : 0, status, overdue };
}

export const PROGRESS_LABEL: Record<RoadmapProgress["status"], string> = {
  empty: "No milestones yet",
  "not-started": "Not started",
  "on-track": "On track",
  behind: "Needs attention",
  complete: "Complete",
};

/* Qualifications ------------------------------------------------------------------------- */

export function qualifications(s: JourneySources): Qualification[] {
  const courseName = (id: string) => s.courses.find((c) => c.id === id)?.title ?? "Course";
  const certs: Qualification[] = s.certifications
    .filter((c) => c.userId === s.userId)
    .map((c) => ({ id: `cert-${c.id}`, title: c.name, issuer: c.issuer, date: c.issuedAt, expiresAt: c.expiresAt ?? null, kind: "certification", origin: c.source === "internal" ? "verified" : "self", source: c.source === "internal" ? "Learning" : "Recorded by you", href: "/learning/certifications" }));
  // A course with its own certificate is already listed once; don't count it twice.
  const certified = new Set(s.certifications.filter((c) => c.userId === s.userId && c.courseId).map((c) => c.courseId));
  const courses: Qualification[] = s.competence
    .filter((r) => r.userId === s.userId && (r.status === "competent" || r.status === "completed") && r.awardedAt && !certified.has(r.courseId))
    .map((r) => ({ id: `comp-${r.id}`, title: courseName(r.courseId), issuer: "LOGIC ONE Learning", date: r.awardedAt!, expiresAt: r.expiresAt, kind: "course", origin: "verified", source: r.status === "competent" ? "Competent" : "Completed", href: `/learning/library/${r.courseId}` }));
  const programmes: Qualification[] = s.externalTraining
    .filter((t) => t.userId === s.userId && t.status === "completed")
    .map((t) => ({ id: `ext-${t.id}`, title: t.programme, issuer: t.provider, date: t.completedAt ?? t.targetCompletion, kind: "programme", origin: "self", source: "Individual development", href: "/performance/individual-development" }));
  return [...certs, ...courses, ...programmes].sort(byDateDesc);
}

/* Achievements -------------------------------------------------------------------------------- */

export function achievementViews(s: JourneySources): AchievementView[] {
  const own: AchievementView[] = s.achievements
    .filter((a) => a.userId === s.userId)
    .map((a) => ({ id: a.id, title: a.title, description: a.description, date: a.date, category: a.category ?? "other", kind: "achievement", origin: "self", source: "Recorded by you", record: a }));
  const awards: AchievementView[] = s.profileId
    ? s.awards
        .filter((a) => a.stage === "announced" && a.winnerProfileId === s.profileId)
        .map((a) => ({ id: `award-${a.id}`, title: a.title, description: a.winnerCitation ?? "Award winner.", date: a.announcedAt ?? a.updatedAt, category: "people", kind: "award", origin: "verified", source: "Awards", href: `/explore/awards/${a.id}` }))
    : [];
  // Objectives a manager rated "exceeds" (4 or 5) in a completed KPI agreement.
  const kpi: AchievementView[] = s.agreements
    .filter((a) => a.employeeId === s.userId && a.status === "completed" && a.finalAssessment)
    .flatMap((a) =>
      a.finalAssessment!.managerRatings
        .filter((r) => r.rating >= 4)
        .map((r) => {
          const objective = a.objectives.find((o) => o.id === r.objectiveId);
          return { id: `kpi-${a.id}-${r.objectiveId}`, title: `Exceeded: ${objective?.title ?? "KPI objective"}`, description: r.comment || `Rated ${r.rating} of 5 in ${a.title}.`, date: a.completedAt ?? a.updatedAt, category: "performance" as const, kind: "kpi" as const, origin: "verified" as const, source: "KPIs", href: `/kpis/${a.id}` };
        }),
    );
  const quals: AchievementView[] = qualifications(s).map((q) => ({ id: q.id, title: q.title, description: `${q.issuer}${q.expiresAt ? ` · valid until ${q.expiresAt.slice(0, 10)}` : ""}`, date: q.date, category: "learning", kind: "qualification", origin: q.origin, source: q.source, href: q.href }));
  return [...own, ...awards, ...kpi, ...quals].sort(byDateDesc);
}

export function achievementGlance(list: AchievementView[], items: JourneyItem[]) {
  return {
    recognitions: list.filter((a) => a.kind === "achievement" || a.kind === "kpi").length,
    awards: list.filter((a) => a.kind === "award").length,
    qualifications: list.filter((a) => a.kind === "qualification").length,
    milestones: items.filter((i) => (i.type === "milestone" || i.type === "personal") && i.status === "completed").length,
  };
}

export function categoryBreakdown(list: AchievementView[]) {
  const total = list.length;
  return CATEGORY_ORDER.map((category) => {
    const count = list.filter((a) => a.category === category).length;
    return { category, label: CATEGORY_LABEL[category], count, percent: total ? Math.round((count / total) * 100) : 0 };
  });
}

/* Portfolio ---------------------------------------------------------------------------------- */

export function portfolioGlance(s: JourneySources) {
  const live = s.portfolio.filter((p) => p.userId === s.userId && !p.archived);
  return {
    projects: live.filter((p) => p.kind === "project").length,
    contributions: live.filter((p) => p.kind === "contribution").length,
    certifications: qualifications(s).length,
    skills: s.areas.filter((a) => a.userId === s.userId).length,
  };
}

/* Timeline ---------------------------------------------------------------------------------- */

export function timeline(s: JourneySources): TimelineEvent[] {
  const career: TimelineEvent[] = s.employment
    .filter((r) => r.userId === s.userId)
    .map((r) => ({
      id: `emp-${r.id}`,
      date: r.startDate,
      title: r.kind === "joined" ? `Joined as ${r.title}` : r.kind === "promotion" ? `Promotion: ${r.title}` : r.kind === "transfer" ? `Transfer: ${r.title}` : `${r.title}${r.organisation ? `, ${r.organisation}` : ""}`,
      description: r.description ?? `${r.department}`,
      category: "career",
      origin: "verified",
    }));
  const achievements: TimelineEvent[] = achievementViews(s).map((a) => ({
    id: `ach-${a.id}`,
    date: a.date,
    title: a.title,
    description: a.description,
    category: a.kind === "qualification" ? "qualification" : a.kind === "award" ? "recognition" : "achievement",
    origin: a.origin,
  }));
  const work: TimelineEvent[] = s.portfolio
    .filter((p) => p.userId === s.userId && !p.archived)
    .map((p) => ({ id: `pf-${p.id}`, date: p.date, title: p.title, description: p.outcome ?? p.description, category: p.kind === "project" ? "project" : "contribution", origin: "self" }));
  const done: TimelineEvent[] = s.items
    .filter((i) => i.userId === s.userId && (i.type === "milestone" || i.type === "personal") && i.status === "completed")
    .map((i) => ({ id: `ji-${i.id}`, date: i.completedAt ?? i.targetDate, title: i.title, description: i.description, category: "milestone", origin: "self", item: i }));
  return [...career, ...achievements, ...work, ...done].filter((e) => new Date(e.date) <= s.now).sort(byDateDesc);
}

export function journeyOverview(s: JourneySources, employmentStart: string | undefined) {
  const roles = s.employment.filter((r) => r.userId === s.userId && r.kind !== "previous");
  const years = employmentStart ? (s.now.getTime() - new Date(employmentStart).getTime()) / (365.25 * 86_400_000) : 0;
  const live = s.portfolio.filter((p) => p.userId === s.userId && !p.archived);
  return {
    years: Math.max(0, Math.round(years * 10) / 10),
    roles: roles.length,
    milestones: s.items.filter((i) => i.userId === s.userId && (i.type === "milestone" || i.type === "personal") && i.status === "completed").length,
    contributions: live.length,
  };
}

/** Role history, newest first. Previous employers are included as experience. */
export function roleProgression(employment: EmploymentRecord[], userId: string) {
  return employment.filter((r) => r.userId === userId).sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** Most recent highlights for My Vision: achievements, recognition, qualifications and contributions. */
export function recentHighlights(s: JourneySources, limit = 3) {
  return timeline(s)
    .filter((e) => e.category !== "career" && e.category !== "milestone")
    .slice(0, limit);
}
