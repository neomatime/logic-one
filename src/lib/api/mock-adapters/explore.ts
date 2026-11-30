import { DEMO_ORG_ID } from "@/data/seeds/explore-organisation";
import { LINKEDIN_ERROR, normaliseLinkedInUrl } from "@/lib/linkedin";
import { darkBackgroundProblem } from "@/lib/organisation-config/colour";
import { hubProblems } from "@/lib/organisation-config/hub";
import type { ExploreRepository } from "@/lib/api/contracts/explore";
import { createId } from "@/lib/utils";
import type { ID, Permission } from "@/types/domain";
import type { Celebration, ExploreSection, OrganisationConfig, UpcomingEvent } from "@/types/explore";
import { database } from "./database";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const configs = collection("exploreConfigs");
const people = collection("peopleProfiles");
const culture = collection("cultureItems");
const vacancies = collection("vacancies");
const applications = collection("jobApplications");
const news = collection("newsArticles");
const products = collection("products");
const orders = collection("shopOrders");
const users = collection("users");
const roles = collection("roles");
const sessions = collection("trainingSessions");

const DAY = 86_400_000;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Next occurrence of a day and month, today included. 29 February falls on the 28th in other years. */
export function nextOccurrence(month: number, day: number, from = startOfToday()) {
  for (const year of [from.getFullYear(), from.getFullYear() + 1]) {
    const last = new Date(year, month, 0).getDate();
    const d = new Date(year, month - 1, Math.min(day, last));
    if (d >= from) return d;
  }
  return new Date(from.getFullYear() + 1, month - 1, day);
}

function validBirthday(b: { month: number; day: number } | null | undefined) {
  if (!b) return true;
  return Number.isInteger(b.month) && b.month >= 1 && b.month <= 12 && Number.isInteger(b.day) && b.day >= 1 && b.day <= new Date(2024, b.month, 0).getDate();
}

export interface Viewer {
  userId: ID | null;
  signedIn: boolean;
  can: (p: Permission) => boolean;
}

export async function viewer(): Promise<Viewer> {
  const actor = getMockActor();
  if (!actor) return { userId: null, signedIn: false, can: () => false };
  const user = (await users.all()).find((u) => u.id === actor && u.status === "active");
  if (!user) return { userId: null, signedIn: false, can: () => false };
  const perms = new Set((await roles.all()).find((r) => r.key === user.roleKey)?.permissions ?? []);
  return { userId: actor, signedIn: true, can: (p) => perms.has(p) };
}

async function config(): Promise<OrganisationConfig> {
  const c = (await configs.all()).find((x) => x.orgId === DEMO_ORG_ID);
  if (!c) throw new RepositoryError("Organisation configuration missing.", "not-found");
  return c;
}

/** Is the section enabled and visible to this viewer? */
export async function sectionOpen(section: ExploreSection, v: Viewer) {
  const c = await config();
  if (section !== "overview" && !c.enabledModules[section]) return false;
  return c.sectionVisibility[section] === "public" || v.signedIn;
}

function require(v: Viewer, p: Permission) {
  if (!v.can(p)) throw new RepositoryError("You do not have permission to manage this content.", "validation");
}

function audienceOk(audience: "public" | "employees", v: Viewer) {
  return audience === "public" || v.signedIn;
}

async function upsert<K extends "peopleProfiles" | "cultureItems" | "vacancies" | "newsArticles" | "products">(name: K, input: { id?: ID } & Record<string, unknown>, prefix: string) {
  const col = collection(name);
  const { id, ...rest } = input;
  if (id) return col.patch(id, rest as never);
  return col.insert({ ...rest, orgId: DEMO_ORG_ID } as never, prefix);
}

/** Empty → null; otherwise it must be a LinkedIn profile link. Mirrors the future API rule. */
function linkedIn(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const url = normaliseLinkedInUrl(value);
  if (!url) throw new RepositoryError(LINKEDIN_ERROR, "validation");
  return url;
}

export const mockExploreRepository: ExploreRepository = {
  getConfig: () =>
    request(async () => {
      const c = await config();
      if ((await viewer()).signedIn) return c;
      // Support contacts, systems and resources are internal: visitors get none.
      return { ...c, supportContacts: [], hub: c.hub ? { ...c.hub, systems: [], resources: [] } : c.hub };
    }),
  updateConfig: (patch) =>
    request(async () => {
      const v = await viewer();
      const storyOnly = Object.keys(patch).every((k) => ["history", "mission", "vision", "values", "strategicDirection", "leadershipPhilosophy", "milestones", "divisions", "description", "tagline"].includes(k));
      if (!(v.can("explore.configure") || (storyOnly && v.can("explore.content")))) throw new RepositoryError("You do not have permission to change the organisation configuration.", "validation");
      const c = await config();
      const darkProblem = darkBackgroundProblem(patch.darkBackground);
      if (darkProblem) throw new RepositoryError(darkProblem, "validation");
      if ("hub" in patch || "supportContacts" in patch) {
        const problems = hubProblems(patch.hub ?? c.hub, patch.supportContacts ?? c.supportContacts);
        if (problems.length) throw new RepositoryError(problems[0]!, "validation");
      }
      const next = await configs.patch(c.id, patch);
      await recordAudit("explore.config", "OrganisationConfig", c.id, `Updated ${Object.keys(patch).join(", ")}`);
      return next;
    }),

  listPeople: () =>
    request(async () => {
      const v = await viewer();
      const all = (await people.all()).filter((p) => p.orgId === DEMO_ORG_ID);
      if (v.can("explore.content")) return all;
      if (!(await sectionOpen("people", v))) return [];
      const shown = all.filter((p) => p.status === "published" && (v.signedIn ? p.visibleToEmployees : p.visibleToPublic));
      // Contact details are for colleagues only.
      return v.signedIn ? shown : shown.map((p) => ({ ...p, workEmail: null, extension: null }));
    }),
  savePerson: (input) =>
    request(async () => {
      require(await viewer(), "explore.content");
      if (!input.name.trim() || !input.title.trim()) throw new RepositoryError("Name and title are required.", "validation");
      return upsert("peopleProfiles", { ...input, linkedInUrl: linkedIn(input.linkedInUrl) } as never, "pp");
    }),
  setPersonStatus: (id, status) =>
    request(async () => {
      require(await viewer(), "explore.content");
      return people.patch(id, { status });
    }),
  updateMyProfile: (patch) =>
    request(async () => {
      const v = await viewer();
      const mine = (await people.all()).find((p) => p.userId && p.userId === v.userId);
      if (!mine) throw new RepositoryError("You do not have a profile yet. Ask the People team to create one.", "not-found");
      if (patch.bio.trim().length < 10) throw new RepositoryError("Write a short professional biography.", "validation");
      if (!validBirthday(patch.birthday)) throw new RepositoryError("Enter a valid birthday.", "validation");
      return people.patch(mine.id, { ...patch, ...("linkedInUrl" in patch ? { linkedInUrl: linkedIn(patch.linkedInUrl) } : {}) });
    }),

  listCulture: () =>
    request(async () => {
      const v = await viewer();
      const all = (await culture.all()).filter((c) => c.orgId === DEMO_ORG_ID);
      if (v.can("explore.content")) return all;
      if (!(await sectionOpen("life", v))) return [];
      return all.filter((c) => c.status === "published" && audienceOk(c.audience, v));
    }),
  listCelebrations: (days = 30) =>
    request(async () => {
      const v = await viewer();
      if (!v.signedIn || !(await sectionOpen("people", v))) return [];
      const today = startOfToday();
      const until = today.getTime() + days * DAY;
      const accounts = new Map((await users.all()).filter((u) => u.status === "active").map((u) => [u.id, u]));
      const out: Celebration[] = [];
      for (const p of (await people.all()).filter((x) => x.orgId === DEMO_ORG_ID && x.status === "published" && x.visibleToEmployees)) {
        if (p.shareBirthday && p.birthday && validBirthday(p.birthday)) {
          const d = nextOccurrence(p.birthday.month, p.birthday.day, today);
          if (d.getTime() <= until) out.push({ id: `bd-${p.id}`, profileId: p.id, kind: "birthday", date: d.toISOString() });
        }
        const account = p.userId ? accounts.get(p.userId) : undefined;
        if (account) {
          const start = new Date(account.employmentStartDate);
          const d = nextOccurrence(start.getMonth() + 1, start.getDate(), today);
          const years = d.getFullYear() - start.getFullYear();
          if (years >= 1 && d.getTime() <= until) out.push({ id: `an-${p.id}`, profileId: p.id, kind: "anniversary", date: d.toISOString(), years });
        }
      }
      return out.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
    }),
  listUpcomingEvents: (limit = 5) =>
    request(async () => {
      const v = await viewer();
      if (!v.signedIn) return [];
      const now = new Date().toISOString();
      const training: UpcomingEvent[] = (await sessions.all())
        .filter((s) => s.startsAt >= now)
        .map((s) => ({ id: `ts-${s.id}`, title: s.title, startsAt: s.startsAt, audience: `${s.category} training`, location: s.location, href: "/learning/calendar", source: "training" }));
      const events: UpcomingEvent[] = (await sectionOpen("life", v))
        ? (await culture.all())
            .filter((c) => c.orgId === DEMO_ORG_ID && c.kind === "event" && c.status === "published" && c.date >= now)
            .map((c) => ({ id: `ev-${c.id}`, title: c.title, startsAt: c.date, audience: c.audience === "public" ? "Everyone" : "All employees", location: c.location ?? "Details on Life at HIMARK", href: "/explore/life", source: "culture" }))
        : [];
      return [...training, ...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, limit);
    }),
  saveCulture: (input) =>
    request(async () => {
      require(await viewer(), "explore.content");
      return upsert("cultureItems", input as never, "cul");
    }),
  setCultureStatus: (id, status) =>
    request(async () => {
      require(await viewer(), "explore.content");
      return culture.patch(id, { status });
    }),

  listVacancies: () =>
    request(async () => {
      const v = await viewer();
      const all = (await vacancies.all()).filter((j) => j.orgId === DEMO_ORG_ID);
      if (v.can("explore.careers")) return all;
      if (!(await sectionOpen("careers", v))) return [];
      return all.filter((j) => j.status === "published" && audienceOk(j.audience, v));
    }),
  saveVacancy: (input) =>
    request(async () => {
      require(await viewer(), "explore.careers");
      if (input.responsibilities.length === 0 || input.requirements.length === 0) throw new RepositoryError("Add at least one responsibility and one requirement.", "validation");
      const saved = await upsert("vacancies", input as never, "job");
      await recordAudit("explore.vacancy", "Vacancy", saved.id, `Saved vacancy ${saved.title}`);
      return saved;
    }),
  setVacancyStatus: (id, status) =>
    request(async () => {
      require(await viewer(), "explore.careers");
      const current = await vacancies.find(id);
      return vacancies.patch(id, { status, publishedAt: status === "published" ? (current.publishedAt ?? nowIso()) : current.publishedAt });
    }),
  applyToVacancy: (vacancyId, input) =>
    request(async () => {
      const v = await viewer();
      const job = await vacancies.find(vacancyId);
      if (job.status !== "published" || !audienceOk(job.audience, v)) throw new RepositoryError("This vacancy is not open for applications.", "validation");
      if (new Date(job.deadline) < new Date()) throw new RepositoryError("The application deadline has passed.", "validation");
      if (input.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(input.email)) throw new RepositoryError("Enter your name and a valid email address.", "validation");
      return applications.insert({ ...input, orgId: DEMO_ORG_ID, vacancyId, userId: v.userId }, "app");
    }),
  listApplications: () =>
    request(async () => {
      require(await viewer(), "explore.careers");
      return applications.all();
    }),

  listNews: () =>
    request(async () => {
      const v = await viewer();
      const all = (await news.all()).filter((n) => n.orgId === DEMO_ORG_ID);
      if (v.can("explore.content")) return all;
      if (!(await sectionOpen("news", v))) return [];
      return all.filter((n) => n.status === "published" && audienceOk(n.audience, v));
    }),
  saveNews: (input) =>
    request(async () => {
      require(await viewer(), "explore.content");
      const saved = await upsert("newsArticles", { ...input, publishedAt: input.status === "published" ? (input.publishedAt ?? nowIso()) : input.publishedAt } as never, "news");
      await recordAudit("explore.news", "NewsArticle", saved.id, `Saved article ${saved.title}`);
      return saved;
    }),
  setNewsStatus: (id, status) =>
    request(async () => {
      require(await viewer(), "explore.content");
      const current = await news.find(id);
      return news.patch(id, { status, publishedAt: status === "published" ? (current.publishedAt ?? nowIso()) : current.publishedAt });
    }),

  listProducts: () =>
    request(async () => {
      const v = await viewer();
      const c = await config();
      const all = (await products.all()).filter((p) => p.orgId === DEMO_ORG_ID);
      if (v.can("explore.shop")) return all;
      if (!c.enabledModules.shop || !(await sectionOpen("shop", v))) return [];
      // Public visitors never receive employee-only items or employee pricing.
      return all.filter((p) => p.status === "published" && (v.signedIn || !p.employeeOnly)).map((p) => (v.signedIn ? p : { ...p, employeePrice: null }));
    }),
  saveProduct: (input) =>
    request(async () => {
      require(await viewer(), "explore.shop");
      if (input.price <= 0) throw new RepositoryError("Enter a price above zero.", "validation");
      if (input.variants.length === 0) throw new RepositoryError("Add at least one size or variant.", "validation");
      return upsert("products", input as never, "prd");
    }),
  setProductStatus: (id, status) =>
    request(async () => {
      require(await viewer(), "explore.shop");
      return products.patch(id, { status });
    }),
  placeDemoOrder: (lines) =>
    request(async () => {
      const v = await viewer();
      if (!v.signedIn || !v.userId) throw new RepositoryError("Sign in as an employee to order merchandise.", "validation");
      if (lines.length === 0) throw new RepositoryError("Your cart is empty.", "validation");
      const c = await config();
      const all = await products.all();
      const priced = lines.map((l) => {
        const p = all.find((x) => x.id === l.productId && x.status === "published");
        const variant = p?.variants.find((x) => x.id === l.variantId);
        if (!p || !variant) throw new RepositoryError("An item in your cart is no longer available.", "conflict");
        if (l.quantity < 1 || l.quantity > variant.stock) throw new RepositoryError(`Only ${variant.stock} of “${p.name} (${variant.label})” in stock.`, "conflict");
        const unitPrice = c.shop.employeePricing && p.employeePrice ? p.employeePrice : p.price;
        return { p, variant, line: { productId: p.id, variantId: variant.id, name: p.name, variant: variant.label, quantity: l.quantity, unitPrice } };
      });
      for (const { p, variant, line } of priced) {
        await products.patch(p.id, { variants: p.variants.map((x) => (x.id === variant.id ? { ...x, stock: x.stock - line.quantity } : x)) });
      }
      const order = await orders.insert(
        {
          orgId: DEMO_ORG_ID,
          userId: v.userId,
          lines: priced.map((x) => x.line),
          total: priced.reduce((s, x) => s + x.line.unitPrice * x.line.quantity, 0),
          currency: c.currency.code,
          status: "demo-confirmed",
          reference: `HM-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
        },
        "ord",
      );
      await recordAudit("shop.demo-order", "ShopOrder", order.id, `Demo order ${order.reference}`);
      return order;
    }),
  listMyOrders: () =>
    request(async () => {
      const v = await viewer();
      return v.userId ? (await orders.all()).filter((o) => o.userId === v.userId) : [];
    }),

  uploadImage: (file) =>
    request(async () => {
      if (!file.type.startsWith("image/")) throw new RepositoryError("Choose an image file.", "validation");
      if (file.size > 5 * 1024 * 1024) throw new RepositoryError("Images must be 5 MB or smaller.", "validation");
      const id = createId("img");
      await database.putBlob(id, file);
      return id;
    }),
  getImage: (blobId) => database.getBlob(blobId),
};
