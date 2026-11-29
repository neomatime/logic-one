import { beforeEach, describe, expect, it } from "vitest";
import { CURRENT_USER_ID } from "@/data/seeds";
import { availableHours, memberCapacity, workingDays } from "@/features/performance/team/services/capacity";
import { database } from "@/lib/api/mock-adapters/database";
import { demoActAs, repositories, setSessionActor } from "@/lib/repositories";
import type { CapacityProfile, User, WorkItem } from "@/types/domain";

const t = repositories.team;
const range = { start: new Date(2026, 10, 30), end: new Date(2026, 11, 13, 23, 59) }; // two working weeks
const org = { capacityHealthyMax: 85, capacityApproachingMax: 100 };
const user = { id: "u-x" } as User;
const profile: CapacityProfile = { id: "c", userId: "u-x", weeklyHours: 40, reservedWeeklyHours: 0, createdAt: "", updatedAt: "" };
const task = (hours: number | null, extra: Partial<WorkItem> = {}): WorkItem =>
  ({ id: Math.random().toString(), userId: "u-x", title: "t", description: "", priority: "medium", status: "in-progress", plannedDate: "2026-12-01T09:00:00Z", dueDate: "2026-12-05T17:00:00Z", blocker: null, personal: false, estimatedHours: hours, revisions: [], corrections: [], createdAt: "", updatedAt: "", ...extra }) as WorkItem;

beforeEach(async () => {
  setSessionActor(CURRENT_USER_ID);
  await database.reset();
});

describe("capacity calculations", () => {
  it("subtracts approved leave and known commitments", () => {
    expect(workingDays(range)).toBe(10);
    expect(availableHours(profile, [], range)).toBe(80);
    const leave = [{ id: "l", userId: "u-x", type: "leave" as const, start: "2026-12-01T00:00:00", end: "2026-12-02T23:59:00", hoursPerDay: 8, approved: true, createdAt: "", updatedAt: "" }];
    expect(availableHours({ ...profile, reservedWeeklyHours: 4 }, leave, range)).toBe(80 - 16 - 8);
  });

  it("computes utilisation and allows it to exceed 100%", () => {
    const c = memberCapacity(user, { items: [task(60), task(40)], profiles: [profile], availability: [] }, range, org);
    expect(c.utilisation).toBe(125);
    expect(c.status).toBe("over");
  });

  it("reports Capacity Unknown instead of guessing", () => {
    expect(memberCapacity(user, { items: [task(10)], profiles: [], availability: [] }, range, org).status).toBe("unknown");
    const mostlyUnestimated = memberCapacity(user, { items: [task(null), task(null), task(8)], profiles: [profile], availability: [] }, range, org);
    expect(mostlyUnestimated).toMatchObject({ status: "unknown", utilisation: null });
  });

  it("ignores personal notes and finished work", () => {
    const c = memberCapacity(user, { items: [task(40, { personal: true }), task(40, { status: "completed" }), task(20)], profiles: [profile], availability: [] }, range, org);
    expect(c.assigned).toBe(20);
  });
});

describe("team repository", () => {
  it("returns only the manager's reporting line and never personal notes", async () => {
    const snap = await t.getTeamSnapshot();
    expect(snap.members.every((m) => m.managerId === CURRENT_USER_ID)).toBe(true);
    expect(snap.items.some((i) => i.personal)).toBe(false);
    const asNaledi = await demoActAs("u-naledi", () => t.getTeamSnapshot());
    expect(asNaledi.members).toHaveLength(0);
  });

  it("assigns, reprioritises and reassigns transparently", async () => {
    const task1 = await t.assignTask("u-anele", { title: "Prototype usability test", description: "", priority: "medium", plannedDate: new Date().toISOString(), dueDate: new Date(Date.now() + 5 * 864e5).toISOString(), estimatedHours: 6 });
    expect(task1).toMatchObject({ userId: "u-anele", assignedBy: CURRENT_USER_ID });
    const updated = await t.updateAllocation(task1.id, { priority: "high" }, "Client demo moved forward");
    expect(updated.revisions).toHaveLength(1);
    await expect(t.reassignTask(task1.id, "u-ruan", "")).rejects.toThrow(/Explain/);
    const moved = await t.reassignTask(task1.id, "u-ruan", "Anele is on the onboarding project this week");
    expect(moved.userId).toBe("u-ruan");
    const notes = await demoActAs("u-ruan", () => repositories.system.listNotifications());
    expect(notes.some((n) => n.title === "Commitment assigned to you")).toBe(true);
    const actions = (await t.getTeamSnapshot()).supportActions;
    expect(actions.some((a) => a.type === "reassigned" && a.taskId === task1.id)).toBe(true);
    await expect(t.deleteSupportAction(actions.find((a) => a.type === "reassigned")!.id)).rejects.toThrow(/transparency/);
  });

  it("cannot change employee-owned records", async () => {
    const snap = await t.getTeamSnapshot();
    const own = snap.items.find((i) => !i.assignedBy && i.status !== "completed")!;
    await expect(t.updateAllocation(own.id, { priority: "high" }, "please")).rejects.toThrow(/Only commitments you assigned/);
    await expect(t.reassignTask(own.id, "u-anele", "rebalancing work")).rejects.toThrow(/Only commitments you assigned/);
    const clar = await t.requestClarification(own.id, "Is the extract still blocked?");
    expect(clar.status).toBe("open");
  });

  it("updates capacity and leave", async () => {
    await expect(t.saveCapacityProfile("u-kagiso", { weeklyHours: 40, reservedWeeklyHours: 45, note: null })).rejects.toThrow(/Reserved/);
    const p = await t.saveCapacityProfile("u-kagiso", { weeklyHours: 40, reservedWeeklyHours: 2, note: null });
    expect(p.userId).toBe("u-kagiso");
    const leave = await t.createAvailability({ userId: "u-kagiso", type: "leave", start: new Date().toISOString(), end: new Date(Date.now() + 864e5).toISOString(), hoursPerDay: 8, approved: true, note: null });
    await t.deleteAvailability(leave.id);
    await expect(t.saveCapacityProfile("u-john", { weeklyHours: 40, reservedWeeklyHours: 0, note: null })).rejects.toThrow(/reporting line/);
  });
});
