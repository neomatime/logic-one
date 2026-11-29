import { beforeEach, describe, expect, it } from "vitest";
import { createSeedData, CURRENT_USER_ID } from "@/data/seeds";
import { accountabilityContext, lockedRecordIds, tasksInView, viewRange, visibleWork } from "@/features/my-work/services/work-logic";
import { database } from "@/lib/api/mock-adapters/database";
import { demoActAs, repositories, setSessionActor } from "@/lib/repositories";

const w = repositories.work;

beforeEach(async () => {
  setSessionActor(CURRENT_USER_ID);
  await database.reset();
});

describe("work logic", () => {
  const today = new Date(2026, 10, 25, 10); // Wednesday
  const seed = createSeedData(today);

  it("shows the same task records in today, week and month views (no duplicates)", () => {
    const john = seed.workItems.filter((t) => t.userId === CURRENT_USER_ID);
    const todayIds = tasksInView(john, "today", today).map((t) => t.id);
    const week = tasksInView(john, "week", today).map((t) => t.id);
    const month = tasksInView(john, "month", today).map((t) => t.id);
    expect(todayIds.every((id) => week.includes(id))).toBe(true);
    expect(new Set(week).size).toBe(week.length);
    expect(month.every((id) => john.some((t) => t.id === id))).toBe(true);
    expect(viewRange("week", today).start.getDay()).toBe(1);
  });

  it("hides personal notes and unrelated work from managers", () => {
    const data = { items: seed.workItems, entries: seed.workEntries, achievements: seed.workAchievements, links: seed.workKpiLinks, attachments: seed.evidenceAttachments };
    const agreementId = `kpa-${CURRENT_USER_ID}-${today.getFullYear()}`;
    const manager = visibleWork(data, CURRENT_USER_ID, "u-lerato", agreementId);
    expect(manager.items.some((t) => t.personal)).toBe(false);
    expect(manager.items.some((t) => t.title.startsWith("1:1 with Naledi"))).toBe(false); // unlinked, not a blocker
    expect(manager.items.some((t) => t.status === "blocked")).toBe(true); // documented blockers are visible
    const own = visibleWork(data, CURRENT_USER_ID, CURRENT_USER_ID, agreementId);
    expect(own.items.length).toBeGreaterThan(manager.items.length);
  });

  it("locks records that support a completed agreement", () => {
    const locked = lockedRecordIds(seed.workKpiLinks, seed.kpiAgreements, []);
    expect(locked.has("we-11")).toBe(true); // linked to last year's completed agreement
    expect(locked.has("we-1")).toBe(false);
  });

  it("gives accountability context, never a score", () => {
    const data = { items: seed.workItems.filter((t) => t.userId === CURRENT_USER_ID), entries: seed.workEntries, achievements: seed.workAchievements, links: seed.workKpiLinks, attachments: seed.evidenceAttachments };
    const ctx = accountabilityContext(data, { start: new Date(2026, 0, 1), end: new Date(2026, 11, 31) });
    expect(Object.keys(ctx)).not.toContain("score");
    expect(ctx.blockersCommunicated).toBeGreaterThan(0);
  });
});

describe("work repository", () => {
  it("supports task CRUD with revision history", async () => {
    const t = await w.createItem({ title: "Draft RFP", description: "", priority: "high", status: "not-started", plannedDate: new Date().toISOString(), dueDate: null, blocker: null, personal: false });
    await expect(w.updateItem(t.id, { status: "blocked" })).rejects.toThrow(/blocker/);
    const blocked = await w.updateItem(t.id, { status: "blocked", blocker: "Awaiting legal input" });
    expect(blocked.revisions).toHaveLength(1);
    const done = await w.updateItem(t.id, { status: "completed" });
    expect(done.completedAt).toBeTruthy();
    await w.deleteItem(t.id);
    expect((await w.listItems()).some((x) => x.id === t.id)).toBe(false);
  });

  it("refuses edits to locked records but accepts corrections", async () => {
    await expect(w.updateEntry("we-11", { title: "Rewritten" })).rejects.toThrow(/completed performance review/);
    await expect(w.deleteEntry("we-11")).rejects.toThrow(/completed performance review/);
    await w.addCorrection("entry", "we-11", "Rollout covered four sites, not all sites.");
    const entry = (await w.listEntries()).find((e) => e.id === "we-11")!;
    expect(entry.title).toBe("Incident reporting SOP rolled out");
    expect(entry.corrections).toHaveLength(1);
  });

  it("prevents managers from altering employee records", async () => {
    await expect(demoActAs("u-lerato", () => w.updateItem("wi-1", { title: "Changed by manager" }))).rejects.toThrow(/owns this record/);
  });

  it("never links personal notes as evidence and links by reference", async () => {
    const agreementId = `kpa-${CURRENT_USER_ID}-${new Date().getFullYear()}`;
    await expect(w.setLinks("task", "wi-4", [{ agreementId, objectiveId: `obj-${CURRENT_USER_ID}-1` }])).rejects.toThrow(/Personal/);
    const links = await w.setLinks("task", "wi-3", [{ agreementId, objectiveId: `obj-${CURRENT_USER_ID}-3` }]);
    expect(links[0]).toMatchObject({ recordType: "task", recordId: "wi-3" });
  });

  it("carries unfinished tasks forward without duplicating them", async () => {
    const before = (await w.listItems()).length;
    const moved = await w.carryForward(["wi-6"], new Date().toISOString());
    expect(moved[0]!.carriedFrom).toBeTruthy();
    expect((await w.listItems()).length).toBe(before);
  });
});

describe("annual review generation", () => {
  it("builds a draft without ratings and freezes it on submission", async () => {
    const agreementId = `kpa-${CURRENT_USER_ID}-${new Date().getFullYear()}`;
    const draft = await repositories.evidence.generateAnnualReview(agreementId);
    expect(draft.status).toBe("draft");
    expect(draft.objectives.length).toBe(6);
    expect(draft.objectives.some((o) => o.records.some((r) => r.source === "manager"))).toBe(true);
    expect(JSON.stringify(draft)).not.toMatch(/overallRating/);
    await repositories.evidence.updateAnnualReview(draft.id, { employeeComments: "Strong delivery year.", omittedEvidence: "Two weeks approved leave in July." });
    const submitted = await repositories.evidence.submitAnnualReview(draft.id);
    expect(submitted.status).toBe("submitted");
    await expect(repositories.evidence.updateAnnualReview(draft.id, { employeeComments: "x", omittedEvidence: "" })).rejects.toThrow(/immutable/);
    await expect(repositories.evidence.generateAnnualReview(agreementId)).rejects.toThrow(/snapshot/);
    // Records referenced by the submitted review are now locked.
    const referenced = submitted.achievements[0]!.recordId;
    await expect(w.updateAchievement(referenced, { title: "Edited" })).rejects.toThrow(/completed performance review/);
    // The manager can read the submitted summary; the employee's personal notes stay private.
    const managerView = await demoActAs("u-lerato", () => repositories.evidence.listAnnualReviews());
    expect(managerView.map((r) => r.id)).toContain(draft.id);
    const managerWork = await demoActAs("u-lerato", () => repositories.evidence.getAgreementWork(agreementId));
    expect(managerWork.items.some((t) => t.personal)).toBe(false);
  });
});
