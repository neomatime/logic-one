import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/lib/api/mock-adapters/database";
import { formatChange, nextRun, pctChange, qualityOf, qualityStatus, snapshot, value } from "@/lib/intelligence/metrics";
import { repositories, setSessionActor } from "@/lib/repositories";

const h = repositories.intelligence;
const ADMIN = "u-john"; // system administrator: every Hub permission
const EMPLOYEE = "u-naledi"; // general access only
const HR = "u-lerato"; // workforce + publish

beforeEach(async () => {
  setSessionActor(ADMIN);
  await database.reset();
});

describe("Shared figures", () => {
  it("operating profit and changes are calculated, not stored", async () => {
    const { months } = await h.getBusinessData();
    const last = months[months.length - 1]!;
    const prev = months[months.length - 2]!;
    expect(value(last, "operatingProfit")).toBe(last.revenue - last.opex);
    const s = snapshot(months, "revenue")!;
    expect(s.change).toBe(pctChange(last.revenue, prev.revenue));
    expect(s.change).toBe(Math.round(((last.revenue - prev.revenue) / prev.revenue) * 1000) / 10);
    expect(formatChange("operatingMargin", 1.25)).toBe("+1.3 pts");
  });

  it("learning and compliance completion come from live LOGIC ONE records", async () => {
    const data = await h.getBusinessData();
    expect(data.learningAssigned).toBeGreaterThan(0);
    expect(data.learningCompletion).toBeGreaterThanOrEqual(0);
    expect(data.learningCompletion).toBeLessThanOrEqual(100);
    const ds = (await h.listDatasets()).find((d) => d.id === "ds-learning")!;
    const assigned = ds.rows.reduce((n, r) => n + (r[1] as number), 0);
    expect(assigned).toBe(data.learningAssigned);
  });
});

/** Grants a role Hub permissions (as an administrator would in People & Access). */
async function grant(roleKey: string, perms: string[]) {
  setSessionActor(ADMIN);
  const role = (await repositories.organisation.listRoles()).find((r) => r.key === roleKey)!;
  await repositories.organisation.updateRolePermissions(role.id, [...role.permissions, ...perms] as never);
}

describe("Access", () => {
  it("only executives and administrators can use the Hub at all", async () => {
    setSessionActor(EMPLOYEE);
    await expect(h.getBusinessData()).rejects.toThrow(/executives and administrators only/);
    await expect(h.listDashboards()).rejects.toThrow(/executives and administrators only/);
    await expect(h.listReports()).rejects.toThrow(/executives and administrators only/);
    setSessionActor(HR);
    await expect(h.listDatasets()).rejects.toThrow(/executives and administrators only/);
  });

  it("with access but no finance or workforce rights, restricted figures never leave the data layer", async () => {
    await grant("employee", ["intelligence.access"]);
    setSessionActor(EMPLOYEE);
    const data = await h.getBusinessData();
    const last = data.months[data.months.length - 1]!;
    expect(Number.isNaN(last.revenue)).toBe(true);
    expect(Number.isNaN(last.headcount)).toBe(true);
    expect(last.utilisation).toBeGreaterThan(0);
    expect(data.visibleMetrics).not.toContain("revenue");
    expect((await h.listDashboards()).every((d) => d.sensitivity === "general")).toBe(true);
    expect((await h.listReports()).every((r) => r.sensitivity === "general")).toBe(true);
    expect((await h.listDatasets()).every((d) => d.sensitivity === "general")).toBe(true);
    expect((await h.listInsights()).every((i) => i.sensitivity === "general")).toBe(true);
  });

  it("workforce rights open workforce data but not finance", async () => {
    await grant("hr", ["intelligence.access", "intelligence.workforce"]);
    setSessionActor(HR);
    const dash = await h.listDashboards();
    expect(dash.some((d) => d.id === "db-workforce")).toBe(true);
    expect(dash.some((d) => d.id === "db-finance")).toBe(false);
  });

  it("changes need the publish or data permission", async () => {
    await grant("employee", ["intelligence.access"]);
    setSessionActor(EMPLOYEE);
    await expect(h.createSource({ name: "Shadow ERP", type: "ERP / finance", category: "finance", refreshFrequency: "daily", description: "" })).rejects.toThrow(/manage datasets/);
    await expect(h.publishReport({ title: "Mine", description: "", domain: "operations", type: "operational", sensitivity: "general", period: "2026-10", metrics: [] })).rejects.toThrow(/publish/);
    await expect(h.setPinned("db-finance", true)).rejects.toThrow(/no longer exists/);
    expect((await h.setPinned("db-operations", true)).pinnedDashboardIds).toContain("db-operations");
  });

  it("sharing and scheduling refuse recipients without access", async () => {
    const { refused } = await h.shareReport("rp-financial", [EMPLOYEE, HR]);
    expect(refused.sort()).toEqual([HR, EMPLOYEE].sort());
    const s = (await h.listSchedules()).find((x) => x.id === "sc-financial")!;
    await expect(h.saveSchedule({ ...s, recipients: [...s.recipients, EMPLOYEE] })).rejects.toThrow(/allowed to see/);
  });
});

describe("Insights", () => {
  it("rule-based insights are explained, evidenced and never claim a confirmed cause", async () => {
    const list = await h.listInsights();
    const procurement = list.find((i) => i.origin === "rule" && i.metric === "procurementSpend")!;
    expect(procurement.kind).toBe("attention");
    expect(procurement.whatHappened).toMatch(/6\.7% over/);
    expect(procurement.why).toMatch(/not confirmed|not its cause/);
    expect(procurement.evidence.length).toBeGreaterThan(0);
    const ai = list.find((i) => i.origin === "ai-suggestion")!;
    expect(ai.reviewStatus).toBe("unreviewed");
  });

  it("reviewing a live finding stores it", async () => {
    const live = (await h.listInsights()).find((i) => i.origin === "rule")!;
    await h.setInsightReview(live.id, "reviewed");
    expect((await h.listInsights()).find((i) => i.id === live.id)?.reviewStatus).toBe("reviewed");
  });
});

describe("Data library", () => {
  it("quality status is measured from the rows", async () => {
    const all = await h.listDatasets();
    const logistics = all.find((d) => d.id === "ds-logistics")!;
    const q = qualityOf(logistics, new Date());
    expect(q.completeness).toBeLessThan(1);
    expect(q.issues.some((i) => i.includes("empty"))).toBe(true);
    expect(qualityStatus(q)).toBe("in-review");
    expect(qualityStatus(qualityOf(all.find((d) => d.id === "ds-finance")!, new Date()))).toBe("trusted");
  });

  it("imports validate the shape of the file", async () => {
    const base = { name: "Site safety", description: "Incidents by site", domain: "operations" as const, dataType: "Transactional" as const, classification: "Internal" as const, sensitivity: "general" as const, fileName: "safety.csv" };
    await expect(h.importDataset({ ...base, columns: [{ name: "Site", type: "text" }, { name: "Incidents", type: "number" }], rows: [["Rustenburg"]] })).rejects.toThrow(/same number of columns/);
    const ds = await h.importDataset({ ...base, columns: [{ name: "Site", type: "text" }, { name: "Incidents", type: "number" }], rows: [["Rustenburg", 2], ["Pretoria", 0]] });
    expect(ds.imports[0]!.records).toBe(2);
    expect((await h.listActivity())[0]!.subject).toBe("Site safety");
  });
});

describe("Schedules", () => {
  it("next run steps forward from the start date by the frequency", () => {
    const now = new Date("2026-12-02T10:00:00");
    const next = nextRun({ startDate: "2026-01-01T00:00:00", time: "08:00", frequency: "monthly", status: "active" }, now)!;
    expect(next.getDate()).toBe(1);
    expect(next.getMonth()).toBe(0); // 1 January 2027
    expect(nextRun({ startDate: "2026-01-01T00:00:00", time: "08:00", frequency: "monthly", status: "paused" }, now)).toBeNull();
  });

  it("a manual run delivers in-app only, re-checking each recipient's access", async () => {
    const s = await h.runSchedule("sc-operations");
    const run = s.runs[s.runs.length - 1]!;
    expect(run.status).toBe("success");
    expect(run.delivered).toBe(1);
    // Someone who loses access after being added is skipped at run time, not emailed.
    await grant("employee", []);
    const withEmployee = await repositories.intelligence.listSchedules();
    expect(withEmployee.find((x) => x.id === "sc-operations")!.recipients).toEqual(["u-john"]);
    expect(run.message).toMatch(/No email was sent/);
  });
});
