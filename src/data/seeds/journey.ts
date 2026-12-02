import type { Department, DevelopmentArea, EmploymentRecord, JourneyItem, JourneyProfile, PortfolioEntry, User } from "@/types/domain";
import { type SeedClock, stamp } from "../factories";
import { CURRENT_USER_ID } from "./people";

const PRIVATE = { vision: false, roadmap: false, portfolio: false, achievements: false };

/** Days between the seed moment and a date. */
const daysFrom = (clock: SeedClock, iso: string) => Math.round((new Date(iso).getTime() - clock.now.getTime()) / 86_400_000);

/**
 * My Journey sample data. Role history matches each account's start date and job title;
 * career plans use the prototype's own people and projects (VESPER, the shift-handover pilot).
 */
export function seedJourney(clock: SeedClock, users: User[], departments: Department[]) {
  const dept = (id: string) => departments.find((d) => d.id === id)?.name ?? "—";

  /* Formal role history (HR records). --------------------------------------------- */
  const employmentRecords: EmploymentRecord[] = [];
  const role = (userId: string, n: number, r: Omit<EmploymentRecord, "id" | "userId" | "createdAt" | "updatedAt">) =>
    employmentRecords.push({ id: `emp-${userId}-${n}`, userId, ...r, ...stamp(clock, 300) });
  for (const u of users) {
    const start = u.employmentStartDate;
    const tenure = -daysFrom(clock, start);
    if (u.id === CURRENT_USER_ID) {
      const promoted = clock.iso(-Math.round(tenure * 0.45));
      role(u.id, 0, { title: "Business Analyst", department: "Consulting", organisation: "Previous employer", startDate: clock.iso(-tenure - 1100), endDate: clock.iso(-tenure - 30), kind: "previous", description: "Business analysis and process design for mining clients." });
      role(u.id, 1, { title: "Operations Manager", department: dept(u.departmentId), startDate: start, endDate: promoted, kind: "joined", description: "Joined to run day-to-day delivery for the operations team." });
      role(u.id, 2, { title: u.jobTitle, department: dept(u.departmentId), startDate: promoted, endDate: null, kind: "promotion", description: "Leads operations and the VESPER field rollouts." });
    } else if (u.id === "u-naledi") {
      const promoted = clock.iso(-Math.round(tenure * 0.35));
      role(u.id, 1, { title: "Junior Process Engineer", department: dept(u.departmentId), startDate: start, endDate: promoted, kind: "joined" });
      role(u.id, 2, { title: u.jobTitle, department: dept(u.departmentId), startDate: promoted, endDate: null, kind: "promotion" });
    } else {
      role(u.id, 1, { title: u.jobTitle, department: dept(u.departmentId), startDate: start, endDate: null, kind: "joined" });
    }
  }

  /* Career plans. ----------------------------------------------------------------- */
  const journeyProfiles: JourneyProfile[] = [
    {
      id: `jp-${CURRENT_USER_ID}`,
      userId: CURRENT_USER_ID,
      vision: "To grow into an executive role that leads delivery across all of HIMARK's mining clients, and to make our operations fully digital and data-driven along the way.",
      visionUpdatedAt: clock.iso(-21),
      roadmapSummary: "Build the leadership, commercial and data skills an operations executive needs, while delivering VESPER phase 2 and completing my MBA.",
      nextRole: { title: "Executive: Operations & Delivery", department: "Leadership", targetDate: clock.iso(420) },
      mentorUserId: "u-lerato",
      sharing: { vision: true, roadmap: true, portfolio: false, achievements: true },
      ...stamp(clock, 90),
    },
    {
      id: "jp-u-naledi",
      userId: "u-naledi",
      vision: "To become the go-to process improvement specialist for our mining clients.",
      visionUpdatedAt: clock.iso(-40),
      roadmapSummary: "Earn a Lean Six Sigma Black Belt and lead a full site improvement programme.",
      nextRole: { title: "Senior Process Engineer", department: "Operations", targetDate: clock.iso(300) },
      mentorUserId: CURRENT_USER_ID,
      // Shares her roadmap with her manager; keeps her vision private.
      sharing: { ...PRIVATE, roadmap: true },
      ...stamp(clock, 60),
    },
  ];

  type ItemSpec = [userId: string, type: JourneyItem["type"], title: string, day: number, status: JourneyItem["status"], description?: string];
  const ITEMS: ItemSpec[] = [
    [CURRENT_USER_ID, "milestone", "Complete the HIMARK leadership programme", -40, "completed", "Six modules on leading leaders, coaching and change."],
    [CURRENT_USER_ID, "milestone", "Mentor two operations team leads", -15, "completed"],
    [CURRENT_USER_ID, "milestone", "Lead the VESPER phase 2 rollout", 60, "in-progress", "Own delivery across the Rustenburg sites."],
    [CURRENT_USER_ID, "milestone", "Finish my MBA research project", 150, "planned", "Research topic: digital shift handovers in mining."],
    [CURRENT_USER_ID, "milestone", "Present the operations digital strategy to the executive team", 210, "planned"],
    [CURRENT_USER_ID, "milestone", "Step into Executive: Operations & Delivery", 420, "planned"],
    [CURRENT_USER_ID, "focus", "Complete the Advanced Operations Management course", 5, "in-progress"],
    [CURRENT_USER_ID, "focus", "Submit MBA module 4 assignment", 9, "planned"],
    [CURRENT_USER_ID, "focus", "Shadow a client steering committee", 14, "planned"],
    [CURRENT_USER_ID, "focus", "Read two books on financial management", -3, "completed"],
    [CURRENT_USER_ID, "personal", "Spoke on the operations panel at a mining industry conference", -200, "completed"],
    ["u-naledi", "milestone", "Earn Lean Six Sigma Green Belt", -90, "completed"],
    ["u-naledi", "milestone", "Lead a full site improvement programme", 120, "in-progress"],
    ["u-naledi", "milestone", "Earn Lean Six Sigma Black Belt", 260, "planned"],
  ];
  const journeyItems: JourneyItem[] = ITEMS.map(([userId, type, title, day, status, description], i) => ({
    id: `ji-${i + 1}`,
    userId,
    type,
    title,
    description: description ?? null,
    targetDate: clock.iso(day, 12),
    status,
    completedAt: status === "completed" ? clock.iso(Math.min(day, 0), 12) : null,
    ...stamp(clock, Math.max(30, -day)),
  }));

  type AreaSpec = [userId: string, skill: string, current: DevelopmentArea["currentLevel"], target: DevelopmentArea["targetLevel"], basis: DevelopmentArea["basis"], evidence?: string];
  const AREAS: AreaSpec[] = [
    [CURRENT_USER_ID, "Leadership & people management", 3, 5, "manager-confirmed", "Leadership programme completed; 2026 KPI review."],
    [CURRENT_USER_ID, "Operational excellence", 4, 5, "certified", "Lean practitioner certificate."],
    [CURRENT_USER_ID, "Financial & commercial acumen", 2, 4, "self-assessed"],
    [CURRENT_USER_ID, "Stakeholder engagement", 3, 4, "self-assessed"],
    [CURRENT_USER_ID, "Data & analytics", 2, 4, "self-assessed"],
    ["u-naledi", "Lean Six Sigma", 3, 5, "certified", "Green Belt."],
  ];
  const developmentAreas: DevelopmentArea[] = AREAS.map(([userId, skill, currentLevel, targetLevel, basis, evidence], i) => ({ id: `da-${i + 1}`, userId, skill, currentLevel, targetLevel, basis, evidence: evidence ?? null, ...stamp(clock, 50 - i) }));

  type PortfolioSpec = [kind: PortfolioEntry["kind"], title: string, description: string, category: string, day: number, role: string | null, outcome: string | null, source: PortfolioEntry["source"], link?: string];
  const PORTFOLIO: PortfolioSpec[] = [
    ["project", "VESPER phase 1 rollout", "Rolled VESPER out to three operations teams, from training to go-live.", "Delivery", -60, "Delivery lead", "Delivered two weeks early; phase 2 funded.", "hive", "https://hive.himark.example/projects/vesper"],
    ["project", "Digital shift-handover pilot", "Designed and piloted a digital handover checklist on two sites.", "Process improvement", -9, "Sponsor and designer", "Handover time fell from 40 to 26 minutes.", "self"],
    ["project", "LOGIC ONE rollout", "Introduced LOGIC ONE for knowledge, learning and compliance across operations.", "Systems", -30, "Business sponsor", null, "self"],
    ["contribution", "Introduced weekly operations reviews", "A 30-minute weekly review of blockers, safety and delivery across teams.", "Process improvement", -120, null, "Blockers now raised days earlier.", "self"],
    ["contribution", "Coached shift supervisors on digital handovers", "Ran hands-on sessions so supervisors on both pilot sites could run handovers in VESPER.", "Mentorship", -20, null, "All 12 supervisors now run digital handovers.", "self"],
    ["contribution", "Shared VESPER lessons learned with Consulting", "Ran a lessons-learned session so consultants could reuse the rollout playbook.", "Knowledge sharing", -45, null, null, "self"],
  ];
  const portfolioEntries: PortfolioEntry[] = PORTFOLIO.map(([kind, title, description, category, day, role, outcome, source, link], i) => ({
    id: `pf-${i + 1}`,
    userId: CURRENT_USER_ID,
    kind,
    title,
    description,
    category,
    date: clock.iso(day, 12),
    role,
    outcome,
    link: link ?? null,
    evidence: [],
    source,
    archived: false,
    ...stamp(clock, -day),
  }));

  return { journeyProfiles, journeyItems, developmentAreas, portfolioEntries, employmentRecords };
}
