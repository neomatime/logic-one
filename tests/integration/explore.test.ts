import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/lib/api/mock-adapters/database";
import { departmentRoles, findRole, positionsHeldBy } from "@/features/explore/people/org-roles";
import { repositories, setSessionActor } from "@/lib/repositories";

const x = repositories.explore;
const PUBLIC = "";
const EMPLOYEE = "u-naledi";

beforeEach(async () => {
  setSessionActor(PUBLIC);
  await database.reset();
});

describe("Explore visibility", () => {
  it("shows public visitors only published, public content", async () => {
    const news = await x.listNews();
    expect(news.every((n) => n.status === "published" && n.audience === "public")).toBe(true);
    expect(news.map((n) => n.id)).not.toContain("news-5");

    const jobs = await x.listVacancies();
    expect(jobs.map((j) => j.id)).not.toContain("job-6"); // internal vacancy
    expect(jobs.map((j) => j.id)).not.toContain("job-8"); // draft

    const people = await x.listPeople();
    expect(people.map((p) => p.id)).not.toContain("pp-anele"); // public visibility off
  });

  it("keeps the employee-only shop closed to the public", async () => {
    expect(await x.listProducts()).toEqual([]);
    await expect(x.placeDemoOrder([{ productId: "prd-1", variantId: "x", quantity: 1 }])).rejects.toThrow(/sign in/i);
  });

  it("shows signed-in employees internal content but not drafts", async () => {
    setSessionActor(EMPLOYEE);
    const news = await x.listNews();
    expect(news.map((n) => n.id)).toContain("news-5");
    expect(news.map((n) => n.id)).not.toContain("news-8");
    expect((await x.listVacancies()).map((j) => j.id)).toContain("job-6");
    const products = await x.listProducts();
    expect(products.some((p) => p.employeeOnly)).toBe(true);
    expect(products.every((p) => p.status === "published")).toBe(true);
  });

  it("refuses content edits without the content permission", async () => {
    setSessionActor(EMPLOYEE);
    const [article] = await x.listNews();
    await expect(x.setNewsStatus(article!.id, "archived")).rejects.toThrow();
  });

  it("publishes an organisation structure without personal data", async () => {
    const config = await x.getConfig();
    expect(config.structure?.executives.length).toBeGreaterThan(0);
    expect(JSON.stringify(config.structure)).not.toMatch(/@|\+27/);
  });
});

describe("Organisation structure editing", () => {
  it("lets configuration administrators save the structure", async () => {
    setSessionActor("u-john"); // system administrator
    const { structure } = await x.getConfig();
    const next = await x.updateConfig({ structure: { ...structure!, executives: [...structure!.executives, { id: "ex-new", title: "Group CTO" }] } });
    expect(next.structure?.executives.map((e) => e.title)).toContain("Group CTO");
  });

  it("refuses structure changes from content administrators and employees", async () => {
    const { structure } = await x.getConfig();
    for (const actor of ["u-megan", "u-naledi", ""]) {
      setSessionActor(actor);
      await expect(x.updateConfig({ structure: { ...structure!, hidden: true } })).rejects.toThrow(/permission/);
    }
  });
});

describe("Explore demo shop", () => {
  it("prices orders at the employee price and reduces stock", async () => {
    setSessionActor(EMPLOYEE);
    const product = (await x.listProducts()).find((p) => p.employeePrice && p.variants.some((v) => v.stock >= 2))!;
    const variant = product.variants.find((v) => v.stock >= 2)!;
    const order = await x.placeDemoOrder([{ productId: product.id, variantId: variant.id, quantity: 2 }]);
    expect(order.reference).toMatch(/^HM-DEMO-\d{4}$/);
    expect(order.total).toBe(product.employeePrice! * 2);
    const after = (await x.listProducts()).find((p) => p.id === product.id)!;
    expect(after.variants.find((v) => v.id === variant.id)!.stock).toBe(variant.stock - 2);
    expect((await x.listMyOrders()).map((o) => o.id)).toContain(order.id);
  });

  it("rejects orders beyond available stock", async () => {
    setSessionActor(EMPLOYEE);
    const product = (await x.listProducts())[0]!;
    const variant = product.variants[0]!;
    await expect(x.placeDemoOrder([{ productId: product.id, variantId: variant.id, quantity: variant.stock + 1 }])).rejects.toThrow(/in stock/);
  });
});

describe("Organisation placement", () => {
  it("links the managing director, heads and their teams to profiles", async () => {
    const { placementOf } = await import("@/features/explore/people/org-placement");
    const { structure } = await x.getConfig();
    expect(placementOf(structure, "pp-mpho")).toMatchObject({ unit: "HIMARK Mining & Resources", reportsToId: "pp-ceo" });
    const head = placementOf(structure, "pp-craig")!;
    expect(head.role).toBe("Head of Engineering");
    expect(head.teamIds).toEqual(expect.arrayContaining(["pp-thabo", "pp-ruan"]));
    expect(placementOf(structure, "pp-thabo")).toMatchObject({ unit: "Engineering", reportsToId: "pp-craig" });
    expect(placementOf(structure, "pp-ceo")!.teamIds).toEqual(expect.arrayContaining(["pp-coo", "pp-mpho"]));
  });

  it("gives every department head and team member a published profile", async () => {
    const { structure } = await x.getConfig();
    const people = new Map((await x.listPeople()).map((p) => [p.id, p]));
    for (const d of structure!.departments) {
      expect(d.head).not.toMatch(/\(Group\)/);
      expect(people.get(d.headProfileId!)?.status).toBe("published");
      for (const id of d.memberProfileIds ?? []) expect(people.has(id) || id === "pp-anele").toBe(true);
    }
  });
});

describe("Organogram roles", () => {
  it("gives every department head and position a role with a reporting line", async () => {
    const s = (await x.getConfig()).structure!;
    expect(s.divisions.map((d) => d.name)).toEqual(["HIMARK Mining & Resources"]);
    for (const d of s.departments) {
      const roles = departmentRoles(s, d);
      expect(roles[0]!.kind).toBe("head");
      expect(roles.length).toBe(d.positions.length + 1);
      for (const r of roles) {
        expect(findRole(s, r.id)?.title).toBe(r.title);
        expect(r.purpose.length).toBeGreaterThan(10);
        expect(r.reportsTo).not.toBeNull();
      }
    }
    expect(findRole(s, "pos-eng-3")?.reportsTo?.roleId).toBe("dp-eng-head");
    expect(positionsHeldBy(s, "pp-thabo").map((r) => r.title)).toEqual(["Backend Engineering"]);
  });
});

describe("LinkedIn on people profiles", () => {
  it("stores a normalised link and refuses links to other sites", async () => {
    setSessionActor("u-john");
    const mine = await x.updateMyProfile({ bio: "Leads operations and field rollouts.", expertise: [], visibleToPublic: true, linkedInUrl: "linkedin.com/in/demo-profile" });
    expect(mine.linkedInUrl).toBe("https://www.linkedin.com/in/demo-profile");
    await expect(x.updateMyProfile({ bio: "Leads operations and field rollouts.", expertise: [], visibleToPublic: true, linkedInUrl: "https://example.com/in/demo" })).rejects.toThrow(/LinkedIn/);
    const cleared = await x.updateMyProfile({ bio: "Leads operations and field rollouts.", expertise: [], visibleToPublic: true, linkedInUrl: "" });
    expect(cleared.linkedInUrl).toBeNull();
  });
});
