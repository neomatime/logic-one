import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/lib/api/mock-adapters/database";
import { nextOccurrence } from "@/lib/api/mock-adapters/explore";
import { hubProblems } from "@/lib/organisation-config/hub";
import { repositories, setSessionActor } from "@/lib/repositories";

const x = repositories.explore;

beforeEach(async () => {
  setSessionActor("u-john");
  await database.reset();
});

describe("Organisation hub configuration", () => {
  it("seeds systems, resources and support teams for employees", async () => {
    const c = await x.getConfig();
    expect(c.hub?.systems.map((s) => s.name)).toEqual(["HiVE", "UNISON", "TRACE", "VESPER", "Microsoft 365", "Payroll", "eSign"]);
    // Systems without a real link stay honestly unconnected.
    expect(c.hub?.systems.find((s) => s.name === "Payroll")?.url).toBeNull();
    expect(c.hub?.resources.map((r) => r.href)).toEqual(["/documents/f-brand", "/documents/f-templates", "/documents/f-policies", "/learning/library"]);
  });

  it("hides internal shortcuts and support from visitors", async () => {
    setSessionActor("");
    const c = await x.getConfig();
    expect(c.hub?.systems).toEqual([]);
    expect(c.hub?.resources).toEqual([]);
    expect(c.supportContacts).toEqual([]);
    expect(await x.listCelebrations()).toEqual([]);
    expect(await x.listUpcomingEvents()).toEqual([]);
  });

  it("validates links and contacts before saving", async () => {
    const c = await x.getConfig();
    const hub = { ...c.hub!, systems: [{ ...c.hub!.systems[0]!, url: "http://insecure.example" }] };
    await expect(x.updateConfig({ hub })).rejects.toThrow(/https:\/\//);
    await expect(x.updateConfig({ hub: { ...c.hub!, resources: [{ ...c.hub!.resources[0]!, href: "//evil.example" }] } })).rejects.toThrow(/starting with \//);
    expect(hubProblems(c.hub, [{ id: "a", kind: "it", label: "IT", description: "", email: "not-an-email" }])).toContain("IT: enter a valid email address.");
    const saved = await x.updateConfig({ hub: { ...c.hub!, systems: c.hub!.systems.map((s) => (s.name === "Payroll" ? { ...s, url: "https://payroll.example.com" } : s)), hiddenSections: ["events"] } });
    expect(saved.hub?.systems.find((s) => s.name === "Payroll")?.url).toBe("https://payroll.example.com");
    expect(saved.hub?.hiddenSections).toEqual(["events"]);
  });

  it("only administrators may change the hub", async () => {
    setSessionActor("u-naledi");
    const c = await x.getConfig();
    await expect(x.updateConfig({ hub: c.hub })).rejects.toThrow(/permission/);
  });
});

describe("Celebrations", () => {
  it("shows shared birthdays without a year and work anniversaries from start dates", async () => {
    const list = await x.listCelebrations(30);
    const birthdays = list.filter((c) => c.kind === "birthday").map((c) => c.profileId);
    expect(birthdays).toEqual(expect.arrayContaining(["pp-naledi", "pp-kagiso", "pp-megan", "pp-ruan", "pp-leah", "pp-kyle"]));
    expect(birthdays).not.toContain("pp-lerato"); // outside the 30-day window
    const anniversaries = list.filter((c) => c.kind === "anniversary");
    expect(anniversaries.find((c) => c.profileId === "pp-john")?.years).toBe(4);
    expect(anniversaries.every((c) => (c.years ?? 0) >= 1)).toBe(true);
    expect(list.map((c) => c.date)).toEqual([...list.map((c) => c.date)].sort());
  });

  it("respects the employee's choice not to share", async () => {
    setSessionActor("u-naledi");
    const me = (await x.listPeople()).find((p) => p.id === "pp-naledi")!;
    await x.updateMyProfile({ bio: me.bio, expertise: me.expertise, visibleToPublic: me.visibleToPublic, birthday: me.birthday, shareBirthday: false });
    expect((await x.listCelebrations()).some((c) => c.kind === "birthday" && c.profileId === "pp-naledi")).toBe(false);
    await expect(x.updateMyProfile({ bio: me.bio, expertise: me.expertise, visibleToPublic: me.visibleToPublic, birthday: { month: 2, day: 30 } })).rejects.toThrow(/valid birthday/);
  });

  it("finds the next occurrence of a birthday, including 29 February", () => {
    const from = new Date(2027, 2, 10); // 10 March 2027
    expect(nextOccurrence(3, 10, from).toDateString()).toBe(new Date(2027, 2, 10).toDateString());
    expect(nextOccurrence(3, 9, from).getFullYear()).toBe(2028);
    expect(nextOccurrence(2, 29, new Date(2027, 0, 1)).toDateString()).toBe(new Date(2027, 1, 28).toDateString());
  });
});

describe("Upcoming events", () => {
  it("combines upcoming training sessions and organisation events in date order", async () => {
    const events = await x.listUpcomingEvents(10);
    const now = new Date().toISOString();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.startsAt >= now && e.title && e.audience && e.location)).toBe(true);
    expect(events.map((e) => e.startsAt)).toEqual([...events.map((e) => e.startsAt)].sort());
    expect(events.some((e) => e.source === "culture" && e.title === "Year-end leadership briefing")).toBe(true);
    expect(events.some((e) => e.source === "training" && e.href === "/learning/calendar")).toBe(true);
  });
});
