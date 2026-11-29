import type { AvailabilityPeriod, CapacityProfile, SupportAction, TaskPriority, TaskStatus, User, WorkEntry, WorkItem } from "@/types/domain";
import { createRandom, stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

const TITLES = [
  "Client status report",
  "Process map review",
  "Requirements workshop prep",
  "Data quality checks",
  "Supplier onboarding pack",
  "Dashboard enhancements",
  "Site readiness checklist",
  "Training session delivery",
  "Policy update draft",
  "Integration test cycle",
  "Proposal contribution",
  "Risk register update",
  "Field form configuration",
  "Stakeholder briefing note",
];

/** Workload profile per person: [tasks, hours range, blocked?] — shapes realistic, varied workloads. */
const PROFILE: Record<string, [number, [number, number], boolean]> = {
  "u-sipho": [9, [14, 20], true],
  "u-ruan": [8, [10, 14], false],
  "u-naledi": [6, [4, 8], false],
  "u-thabo": [6, [4, 8], true],
  "u-anele": [3, [2, 5], false],
  "u-zanele": [5, [3, 7], false],
};

export function seedTeamPerformance(clock: SeedClock, users: User[]) {
  const rand = createRandom(314);
  const team = users.filter((u) => u.managerId === CURRENT_USER_ID);

  const capacityProfiles: CapacityProfile[] = team
    .filter((u) => u.id !== "u-kagiso") // no capacity data recorded => "Capacity Unknown"
    .map((u) => ({
      id: `cap-${u.id}`,
      userId: u.id,
      weeklyHours: u.id === "u-megan" ? 32 : 40,
      reservedWeeklyHours: u.id === "u-lerato" ? 6 : u.id === "u-palesa" ? 4 : 2,
      note: u.id === "u-megan" ? "Four-day working week (agreed)." : u.id === "u-lerato" ? "Study time for Master's programme." : null,
      ...stamp(clock, 200),
    }));

  const availability: AvailabilityPeriod[] = [
    { id: "av-1", userId: "u-naledi", type: "leave", start: clock.iso(1, 0), end: clock.iso(3, 23), hoursPerDay: 8, approved: true, note: "Annual leave", ...stamp(clock, 20) },
    { id: "av-2", userId: "u-palesa", type: "leave", start: clock.iso(-1, 0), end: clock.iso(5, 23), hoursPerDay: 8, approved: true, note: "Family responsibility leave", ...stamp(clock, 3) },
    { id: "av-3", userId: "u-thabo", type: "training", start: clock.iso(4, 0), end: clock.iso(4, 23), hoursPerDay: 8, approved: true, note: "AWS exam preparation day", ...stamp(clock, 10) },
  ];

  const items: WorkItem[] = [];
  const entries: WorkEntry[] = [];
  let n = 0;
  for (const user of team) {
    const [count, [minH, maxH], blocked] = PROFILE[user.id] ?? [rand.int(3, 5), [3, 7] as [number, number], false];
    for (let i = 0; i < count; i += 1) {
      n += 1;
      const due = rand.int(-4, 16);
      const statusRoll = rand.next();
      const status: TaskStatus = blocked && i === 0 ? "blocked" : due < -1 && statusRoll > 0.4 ? "completed" : statusRoll > 0.85 ? "completed" : statusRoll > 0.45 ? "in-progress" : "not-started";
      const managerAssigned = i % 2 === 0;
      const estimate = user.id === "u-zanele" && i > 1 ? null : rand.int(minH, maxH);
      items.push({
        id: `tw-${n}`,
        userId: user.id,
        title: `${rand.pick(TITLES)}${i > 3 ? ` (${i})` : ""}`,
        description: "",
        priority: (["high", "medium", "low"] as TaskPriority[])[i % 3]!,
        status,
        plannedDate: clock.iso(Math.min(due, 0) - rand.int(0, 3), 9),
        dueDate: clock.iso(due, 17),
        blocker: status === "blocked" ? (user.id === "u-sipho" ? "Waiting for client data extract; requested twice." : "Test environment unavailable since Monday.") : null,
        personal: false,
        carriedFrom: null,
        completedAt: status === "completed" ? clock.iso(Math.min(due, 0), 15) : null,
        estimatedHours: estimate,
        assignedBy: managerAssigned ? CURRENT_USER_ID : null,
        revisions: [],
        corrections: [],
        ...stamp(clock, 12),
      });
    }
    // A private note that must never appear in Team Performance.
    n += 1;
    items.push({ id: `tw-${n}`, userId: user.id, title: "Personal reminder", description: "Private", priority: "low", status: "not-started", plannedDate: clock.iso(0, 9), dueDate: null, blocker: null, personal: true, carriedFrom: null, completedAt: null, estimatedHours: 1, assignedBy: null, revisions: [], corrections: [], ...stamp(clock, 1) });
  }
  entries.push(
    { id: "we-t1", userId: "u-sipho", date: clock.iso(-1, 16), category: "escalation", title: "Escalated missing client data extract", description: "Client data team has not delivered the extract; analysis milestone at risk.", taskId: items.find((t) => t.userId === "u-sipho" && t.status === "blocked")?.id ?? null, revisions: [], corrections: [], ...stamp(clock, 1) },
    { id: "we-t2", userId: "u-thabo", date: clock.iso(-2, 11), category: "challenge", title: "Test environment outage", description: "Integration tests paused until infrastructure restores the environment.", taskId: null, revisions: [], corrections: [], ...stamp(clock, 2) },
  );

  const supportActions: SupportAction[] = [
    { id: "sa-1", managerId: CURRENT_USER_ID, employeeId: "u-sipho", type: "support", taskId: null, note: "Agreed to move the dashboard enhancement to next sprint to relieve workload.", status: "resolved", ...stamp(clock, 6) },
    { id: "sa-2", managerId: CURRENT_USER_ID, employeeId: "u-thabo", type: "blocker-reviewed", taskId: null, note: "Raised the test environment outage with the IT Systems Lead.", status: "open", ...stamp(clock, 1) },
  ];

  return { capacityProfiles, availability, teamItems: items, teamEntries: entries, supportActions };
}
