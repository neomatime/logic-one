import { beforeEach, describe, expect, it } from "vitest";
import { achievementGlance, achievementViews, categoryBreakdown, journeyOverview, portfolioGlance, qualifications, roadmapProgress, timeline, type JourneySources } from "@/features/my-journey/services/journey-model";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";

const j = repositories.journey;

beforeEach(async () => {
  setSessionActor("u-john");
  await database.reset();
});

async function sources(userId = "u-john"): Promise<JourneySources> {
  setSessionActor(userId);
  const people = await repositories.explore.listPeople();
  return {
    userId,
    profileId: people.find((p) => p.userId === userId)?.id ?? null,
    now: new Date(),
    items: await j.listItems(),
    areas: await j.listAreas(),
    portfolio: await j.listPortfolio(),
    employment: await j.listEmployment(),
    achievements: await repositories.work.listAchievements(),
    certifications: await repositories.learning.listCertifications(),
    competence: await repositories.learning.listCompetence(),
    courses: await repositories.learning.listCourses(),
    externalTraining: await repositories.performance.listExternalTraining(),
    agreements: await repositories.kpis.listAgreements(),
    awards: await repositories.awards.listAwards(),
  };
}

describe("My Journey records", () => {
  it("creates a private profile on first use", async () => {
    setSessionActor("u-kagiso");
    const p = await j.getProfile();
    expect(p.userId).toBe("u-kagiso");
    expect(p.sharing).toEqual({ vision: false, roadmap: false, portfolio: false, achievements: false });
    expect((await j.getProfile()).id).toBe(p.id);
  });

  it("only ever returns and changes the signed-in employee's own records", async () => {
    const mine = await j.listItems();
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((i) => i.userId === "u-john")).toBe(true);
    setSessionActor("u-naledi");
    expect((await j.listItems()).every((i) => i.userId === "u-naledi")).toBe(true);
    await expect(j.deleteItem(mine[0]!.id)).rejects.toThrow(/your own/);
    await expect(j.saveItem({ ...mine[0]!, title: "Hijacked" })).rejects.toThrow(/your own/);
  });

  it("validates milestones, development areas and portfolio entries", async () => {
    await expect(j.saveItem({ type: "milestone", title: " ", targetDate: new Date().toISOString(), status: "planned" })).rejects.toThrow(/title/);
    await expect(j.saveArea({ skill: "Negotiation", currentLevel: 6 as never, targetLevel: 5, basis: "self-assessed" })).rejects.toThrow(/1 \(Awareness\)/);
    await expect(j.savePortfolioEntry({ kind: "project", title: "X project", description: "Something useful", category: "Delivery", date: new Date().toISOString(), link: "http://insecure.example", evidence: [], source: "self", archived: false })).rejects.toThrow(/https/);
    await expect(j.uploadEvidence(new File(["x"], "virus.exe", { type: "application/x-msdownload" }))).rejects.toThrow(/PDF/);
  });

  it("keeps a confirmed skill level only while the level is unchanged", async () => {
    const confirmed = (await j.listAreas()).find((a) => a.basis === "manager-confirmed")!;
    expect((await j.saveArea({ ...confirmed, evidence: "Updated note" })).basis).toBe("manager-confirmed");
    expect((await j.saveArea({ ...confirmed, currentLevel: 4 })).basis).toBe("self-assessed");
    // Employees can't claim a certified level themselves.
    expect((await j.saveArea({ skill: "Negotiation", currentLevel: 2, targetLevel: 4, basis: "certified" })).basis).toBe("self-assessed");
  });

  it("completing an item stamps when it was completed", async () => {
    const item = await j.saveItem({ type: "focus", title: "Read a book on coaching", targetDate: new Date().toISOString(), status: "planned" });
    expect(item.completedAt).toBeNull();
    const done = await j.saveItem({ ...item, status: "completed" });
    expect(done.completedAt).toBeTruthy();
  });
});

describe("Sharing with a manager", () => {
  it("shows a manager only what the employee shared", async () => {
    // Naledi shares her roadmap only; her manager is John.
    const shared = await j.getShared("u-naledi");
    expect(shared.vision).toBeNull();
    expect(shared.roadmap?.milestones.length).toBeGreaterThan(0);
    expect(shared.portfolio).toBeNull();
    expect(shared.achievements).toBeNull();
  });

  it("refuses anyone who is not the employee's manager", async () => {
    setSessionActor("u-naledi");
    await expect(j.getShared("u-thabo")).rejects.toThrow(/direct reports/);
  });

  it("updates sharing only through the employee", async () => {
    setSessionActor("u-naledi");
    await j.updateProfile({ sharing: { vision: true, roadmap: false, portfolio: false, achievements: false } });
    setSessionActor("u-john");
    const shared = await j.getShared("u-naledi");
    expect(shared.vision).toContain("process improvement");
    expect(shared.roadmap).toBeNull();
  });
});

describe("Derived figures", () => {
  it("roadmap progress counts completed milestones", async () => {
    const s = await sources();
    const p = roadmapProgress(s.items, s.now);
    const list = s.items.filter((i) => i.type === "milestone");
    expect(p.total).toBe(list.length);
    expect(p.completed).toBe(list.filter((m) => m.status === "completed").length);
    expect(p.percent).toBe(Math.round((p.completed / p.total) * 100));
    expect(p.status).toBe("on-track");
  });

  it("marks a roadmap as needing attention when a milestone is overdue", () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const p = roadmapProgress([{ id: "a", userId: "u", type: "milestone", title: "Late", targetDate: past, status: "planned", createdAt: past, updatedAt: past }], new Date());
    expect(p.status).toBe("behind");
    expect(p.overdue).toBe(1);
  });

  it("reuses achievements, certifications and course competence without duplicates", async () => {
    const s = await sources();
    const list = achievementViews(s);
    const ids = list.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Self-recorded achievements are the same records KPIs use as evidence.
    expect(list.filter((a) => a.kind === "achievement").map((a) => a.record?.id).sort()).toEqual(s.achievements.map((a) => a.id).sort());
    expect(list.filter((a) => a.origin === "verified").every((a) => !a.record)).toBe(true);
    expect(qualifications(s).length).toBe(list.filter((a) => a.kind === "qualification").length);
  });

  it("category chart and glance figures add up to the underlying records", async () => {
    const s = await sources();
    const list = achievementViews(s);
    expect(categoryBreakdown(list).reduce((n, c) => n + c.count, 0)).toBe(list.length);
    const g = achievementGlance(list, s.items);
    expect(g.recognitions + g.awards + g.qualifications).toBe(list.length);
    const pg = portfolioGlance(s);
    expect(pg.projects + pg.contributions).toBe(s.portfolio.filter((p) => !p.archived).length);
    expect(pg.skills).toBe(s.areas.length);
  });

  it("the timeline is chronological, never in the future, and starts with formal role history", async () => {
    const s = await sources();
    const events = timeline(s);
    expect(events.map((e) => e.date)).toEqual([...events.map((e) => e.date)].sort().reverse());
    expect(events.every((e) => new Date(e.date) <= s.now)).toBe(true);
    const career = events.filter((e) => e.category === "career");
    expect(career.every((e) => e.origin === "verified")).toBe(true);
    expect(career.some((e) => e.title.startsWith("Joined as"))).toBe(true);
  });

  it("role history matches the employee's start date and current title", async () => {
    const users = await repositories.organisation.listUsers();
    for (const u of users) {
      setSessionActor(u.id);
      const roles = await j.listEmployment();
      const joined = roles.find((r) => r.kind === "joined")!;
      expect(joined.startDate).toBe(u.employmentStartDate);
      expect(roles.find((r) => !r.endDate)?.title).toBe(u.jobTitle);
    }
    const s = await sources();
    const overview = journeyOverview(s, users.find((u) => u.id === "u-john")!.employmentStartDate);
    expect(overview.roles).toBe(2);
    expect(overview.years).toBeGreaterThan(3);
  });
});
