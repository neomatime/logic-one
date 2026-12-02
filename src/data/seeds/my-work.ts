import type { AchievementCategory, EvidenceAttachment, TaskPriority, TaskStatus, WorkAchievement, WorkEntry, WorkEntryCategory, WorkItem, WorkKpiLink, WorkRecordType } from "@/types/domain";
import { stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

type TaskSpec = [title: string, description: string, priority: TaskPriority, status: TaskStatus, plannedDay: number, dueDay: number | null, opts?: { blocker?: string; personal?: boolean; carried?: number; kpi?: number[]; user?: string }];

/** Tasks relative to today. Overdue unfinished tasks demonstrate "carry forward". */
const TASKS: TaskSpec[] = [
  ["Review VESPER rollout risk log", "Check open risks before the steering meeting and update owners.", "high", "in-progress", 0, 1, { kpi: [2] }],
  ["Prepare Q4 operations dashboard narrative", "Two-paragraph summary of delivery KPIs for the exec pack.", "medium", "not-started", 0, 2, { kpi: [1, 5] }],
  ["1:1 with Naledi — process improvement backlog", "", "medium", "not-started", 0, null, {}],
  ["Book optometrist appointment", "Personal reminder.", "low", "not-started", 0, null, { personal: true }],
  ["Confirm site access for Rustenburg visit", "Waiting on client security team for access cards.", "high", "blocked", -1, 3, { blocker: "Client security team has not issued visitor access cards; escalated to account manager.", kpi: [2] }],
  ["Finalise supplier SLA comments", "Consolidate legal and ops comments on the new logistics SLA.", "medium", "not-started", -3, -1, { carried: -3 }],
  ["Draft VESPER training plan for field supervisors", "", "medium", "not-started", 2, 6, { kpi: [4] }],
  ["Steering committee: VESPER phase 2 go/no-go", "Present readiness checklist.", "high", "not-started", 3, 3, { kpi: [1] }],
  ["Update HiVE milestones for Q1 plan", "", "low", "not-started", 4, 9, { kpi: [2] }],
  ["Submit MBA semester assignment", "Strategy module, 4,000 words.", "high", "in-progress", 5, 19, { kpi: [4] }],
  ["Quarterly CSAT follow-up calls (3 clients)", "", "medium", "not-started", 9, 14, { kpi: [5] }],
  ["Close out HSE monthly report actions", "", "medium", "completed", -2, -1, { kpi: [2] }],
  ["Approve Sipho's KPI agreement", "", "medium", "completed", -1, 0, {}],
  ["Archive retired operational SOPs", "Superseded by the new incident reporting SOP.", "low", "cancelled", -6, -2, {}],
  ["Weekly plan and status update", "Plan the week and post status to the operations channel.", "low", "completed", -7, -7, { kpi: [6] }],
  ["Document root cause for shift-handover delays", "", "medium", "completed", -12, -9, { kpi: [2, 6] }],
  ["Prepare client workshop materials", "Draft agenda and slides for the process mapping workshop.", "medium", "in-progress", 1, 4, { user: "u-sipho" }],
  ["Personal: renew licence", "", "low", "not-started", 0, null, { user: "u-sipho", personal: true }],
];

type EntrySpec = [day: number, category: WorkEntryCategory, title: string, description: string, opts?: { task?: number; kpi?: number[]; link?: string; user?: string; prev?: number }];

const ENTRIES: EntrySpec[] = [
  [-1, "escalation", "Escalated Rustenburg site access delay", "Raised with the client account manager after two follow-ups; workshop date at risk.", { task: 4, kpi: [2] }],
  [-2, "deliverable", "HSE monthly report actions closed", "All five open actions closed with evidence uploaded to the Compliance folder.", { task: 11, kpi: [2] }],
  [-5, "meeting", "VESPER steering pre-read agreed", "Agreed the go/no-go criteria with the sponsor; decision deferred to steering committee.", { kpi: [1] }],
  [-9, "improvement", "Shift-handover checklist introduced", "Introduced a 6-point digital handover checklist in VESPER; pilot on two sites.", { task: 15, kpi: [2, 6], link: "https://hive.himark.example/projects/vesper/handover-checklist" }],
  [-14, "progress", "Phase 2 field data capture 70% configured", "Configuration of field forms complete for 7 of 10 workflows.", { kpi: [1] }],
  [-21, "challenge", "Vendor API rate limits slowing sync", "Vendor throttling sync to 1 request/sec; agreed temporary batch window while vendor upgrades.", { kpi: [2] }],
  [-28, "contribution", "Supported UNISON onboarding for new mining client", "Mapped operational requirements into the onboarding pack.", { kpi: [5] }],
  [-35, "completed-work", "Q3 operations dashboard published", "Dashboard definitions agreed and published to the Operations folder.", { kpi: [1], link: "https://hive.himark.example/reports/q3-ops" }],
  [-48, "progress", "Learning: completed CBAP mock exam (82%)", "", { kpi: [4] }],
  [-3, "deliverable", "Workshop agenda shared with client", "Agenda approved by the client sponsor.", { user: "u-sipho", kpi: [1] }],
  [-320, "deliverable", "Incident reporting SOP rolled out", "Rolled out across all sites with training for supervisors.", { prev: 2 }],
];

type AchievementSpec = [day: number, title: string, description: string, impact: string, kpi: number[], category: AchievementCategory, link?: string];

const ACHIEVEMENTS: AchievementSpec[] = [
  [-9, "Reduced shift-handover delays by 35%", "Designed and piloted a digital handover checklist across two sites.", "Average handover time fell from 40 to 26 minutes during the pilot.", [2, 6], "performance", "https://hive.himark.example/projects/vesper/pilot-results"],
  [-60, "Delivered VESPER phase 1 two weeks early", "Led the phase 1 rollout across three operations teams.", "Client sponsor formally recognised early delivery; phase 2 funded.", [1, 5], "projects"],
  [-100, "Passed CBAP practice certification", "Completed the IIBA preparation programme.", "Applied business analysis techniques to the VESPER requirements backlog.", [4], "learning"],
];

export function seedMyWork(clock: SeedClock) {
  const year = clock.now.getFullYear();
  const agreementFor = (user: string, prev?: boolean) => `kpa-${user}-${prev ? year - 1 : year}`;
  const objective = (user: string, n: number, prev?: boolean) => `obj-${user}-${prev ? "p" : ""}${n}`;
  const links: WorkKpiLink[] = [];
  const attachments: EvidenceAttachment[] = [];
  const link = (userId: string, recordType: WorkRecordType, recordId: string, n: number, prev?: boolean) =>
    links.push({ id: `wkl-${recordId}-${n}`, userId, recordType, recordId, agreementId: agreementFor(userId, prev), objectiveId: objective(userId, n, prev), ...stamp(clock, 5) });

  const items: WorkItem[] = TASKS.map(([title, description, priority, status, planned, due, opts = {}], i) => {
    const userId = opts.user ?? CURRENT_USER_ID;
    const id = `wi-${i + 1}`;
    for (const n of opts.kpi ?? []) link(userId, "task", id, n);
    return {
      id,
      userId,
      title,
      description,
      priority,
      status,
      plannedDate: clock.iso(planned, 9),
      dueDate: due === null ? null : clock.iso(due, 17),
      blocker: opts.blocker ?? null,
      personal: opts.personal ?? false,
      carriedFrom: opts.carried !== undefined ? clock.iso(opts.carried - 2, 9) : null,
      completedAt: status === "completed" ? clock.iso(Math.min(due ?? planned, 0), 16) : null,
      revisions: [],
      corrections: [],
      ...stamp(clock, Math.max(1, -planned + 3)),
    };
  });

  const entries: WorkEntry[] = ENTRIES.map(([day, category, title, description, opts = {}], i) => {
    const userId = opts.user ?? CURRENT_USER_ID;
    const id = `we-${i + 1}`;
    for (const n of opts.kpi ?? []) link(userId, "entry", id, n);
    if (opts.prev) link(userId, "entry", id, opts.prev, true);
    if (opts.link) attachments.push({ id: `ea-we-${i + 1}`, userId, recordType: "entry", recordId: id, kind: "link", name: "Supporting link", url: opts.link, ...stamp(clock, -day) });
    return {
      id,
      userId,
      date: clock.iso(day, 15),
      category,
      title,
      description,
      taskId: opts.task !== undefined ? `wi-${opts.task}` : null,
      revisions: [],
      corrections: [],
      ...stamp(clock, -day),
    };
  });

  const achievements: WorkAchievement[] = ACHIEVEMENTS.map(([day, title, description, impact, kpi, category, url], i) => {
    const id = `wa-${i + 1}`;
    for (const n of kpi) link(CURRENT_USER_ID, "achievement", id, n);
    if (url) attachments.push({ id: `ea-wa-${i + 1}`, userId: CURRENT_USER_ID, recordType: "achievement", recordId: id, kind: "link", name: "Pilot results", url, ...stamp(clock, -day) });
    return { id, userId: CURRENT_USER_ID, date: clock.iso(day, 12), title, description, impact, category, revisions: [], corrections: [], ...stamp(clock, -day) };
  });
  attachments.push({ id: "ea-wi-16", userId: CURRENT_USER_ID, recordType: "task", recordId: "wi-16", kind: "file", name: "Handover root cause analysis.pdf", sizeBytes: 241_000, blobId: null, ...stamp(clock, 9) });

  return { workItems: items, workEntries: entries, workAchievements: achievements, workKpiLinks: links, evidenceAttachments: attachments };
}
