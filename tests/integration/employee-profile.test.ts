import { beforeEach, describe, expect, it } from "vitest";
import { departmentOf, firstName, openRolesFor, osmDirectionsUrl, osmEmbedUrl, roleSummary, teamOf, teamsChatUrl } from "@/features/explore/people/profile-context";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";

const x = repositories.explore;

beforeEach(async () => {
  setSessionActor("u-john");
  await database.reset();
});

async function data() {
  const config = await x.getConfig();
  const people = await x.listPeople();
  const visible = new Map(people.filter((p) => p.status === "published").map((p) => [p.id, p]));
  return { s: config.structure!, config, people, visible };
}

describe("Employee profile context", () => {
  it("places a team member in their department, managed by the department head", async () => {
    const { s, visible } = await data();
    const thabo = visible.get("pp-thabo")!;
    const dept = departmentOf(s, thabo.id)!;
    expect(dept.name).toBe("Engineering");
    const team = teamOf(s, thabo, visible);
    expect(team.name).toBe("Engineering");
    expect(team.manager?.id).toBe(dept.headProfileId);
    expect(team.reportsToRole).toBe(dept.head);
    expect(team.members.map((m) => m.profile.id)).toContain(thabo.id);
    expect(team.members[0]!.profile.id).toBe(dept.headProfileId);
    expect(new Set(team.members.map((m) => m.profile.id)).size).toBe(team.members.length);
  });

  it("a department head reports to their group executive", async () => {
    const { s, visible } = await data();
    const dept = s.departments.find((d) => d.reportsToExecutiveId && d.headProfileId)!;
    const head = visible.get(dept.headProfileId!)!;
    const exec = s.executives.find((e) => e.id === dept.reportsToExecutiveId)!;
    const team = teamOf(s, head, visible);
    expect(team.reportsToRole).toBe(exec.title);
    expect(team.manager?.id ?? null).toBe(exec.profileId ?? null);
  });

  it("leaders outside a department show their direct reports", async () => {
    const { s, visible } = await data();
    const ceo = visible.get(s.chief.profileId!)!;
    const team = teamOf(s, ceo, visible);
    expect(team.department).toBeNull();
    expect(team.members.length).toBeGreaterThan(0);
    expect(team.members.every((m) => m.teamRole === "Direct report")).toBe(true);
  });

  it("role overview uses the profile's words first, then the role held, and never invents", async () => {
    const { s, visible } = await data();
    const dept = s.departments.find((d) => d.headProfileId && d.headPurpose)!;
    const head = visible.get(dept.headProfileId!)!;
    expect(roleSummary(s, head).overview).toBe(dept.headPurpose);
    expect(roleSummary(s, { ...head, roleOverview: "Own words." }).overview).toBe("Own words.");
    const nobody = { ...head, id: "pp-unplaced", roleOverview: null, responsibilities: [] };
    expect(roleSummary(s, nobody)).toEqual({ roleTitle: null, roleId: null, overview: null, responsibilities: [] });
  });

  it("counts open roles only for published vacancies in the team's departments", async () => {
    const vacancies = await x.listVacancies();
    const eng = openRolesFor(vacancies, ["Engineering"]);
    expect(eng.every((v) => v.status === "published" && v.department === "Engineering")).toBe(true);
    expect(openRolesFor(vacancies, [null, undefined])).toEqual([]);
  });

  it("builds map, directions and Teams links", () => {
    expect(osmEmbedUrl(-26.1076, 28.0567)).toContain("marker=-26.10760%2C28.05670");
    expect(osmDirectionsUrl(-26.1076, 28.0567)).toBe("https://www.openstreetmap.org/directions?route=%3B-26.10760%2C28.05670");
    expect(teamsChatUrl("a.b@himark.example")).toBe("https://teams.microsoft.com/l/chat/0/0?users=a.b%40himark.example");
    expect(firstName("Thabo Maseko")).toBe("Thabo");
  });
});

describe("Employee profile privacy", () => {
  it("shows work email and support contacts to employees only", async () => {
    setSessionActor("u-naledi");
    const employeeView = await x.listPeople();
    expect(employeeView.find((p) => p.id === "pp-thabo")?.workEmail).toBe("thabo.maseko@himark.example");
    expect((await x.getConfig()).supportContacts?.length).toBe(4);

    setSessionActor("");
    const publicView = await x.listPeople();
    expect(publicView.every((p) => !p.workEmail && !p.extension)).toBe(true);
    expect((await x.getConfig()).supportContacts).toEqual([]);
  });

  it("every published profile has a configured office", async () => {
    const { config, people } = await data();
    const offices = new Set((config.offices ?? []).map((o) => o.id));
    expect(people.filter((p) => p.status === "published").every((p) => p.officeId && offices.has(p.officeId))).toBe(true);
  });
});
