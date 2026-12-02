import type { BusinessData, IntelCapability, IntelligenceRepository } from "@/lib/api/contracts/intelligence";
import { canSee, METRICS, ruleInsights, SERIES_METRICS } from "@/lib/intelligence/metrics";
import { createId } from "@/lib/utils";
import type { ID, Permission } from "@/types/domain";
import type { BusinessMonth, IntelActivity, IntelDataset, IntelInsight, IntelSource, MetricKey, Sensitivity } from "@/types/intelligence";
import { database } from "./database";
import { viewer } from "./explore";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const months = collection("businessMonths");
const sources = collection("intelSources");
const datasets = collection("intelDatasets");
const dashboards = collection("intelDashboards");
const reports = collection("intelReports");
const insights = collection("intelInsights");
const schedules = collection("intelSchedules");
const configs = collection("hubConfigs");
const userStates = collection("intelUserStates");
const activity = collection("intelActivity");
const users = collection("users");
const roles = collection("roles");
const documents = collection("documents");
const courses = collection("courses");
const assignments = collection("learningAssignments");
const competence = collection("competenceRecords");
const progress = collection("learningProgress");
const policies = collection("policies");
const acknowledgements = collection("acknowledgements");
const kpiAgreements = collection("kpiAgreements");

const MAX_UPLOAD = 10 * 1024 * 1024;
const MAX_ROWS = 5000;

async function capability(): Promise<IntelCapability & { signedIn: boolean; access: boolean }> {
  const v = await viewer();
  return { signedIn: v.signedIn, access: v.can("intelligence.access"), finance: v.can("intelligence.finance"), workforce: v.can("intelligence.workforce"), publish: v.can("intelligence.publish"), data: v.can("intelligence.data") };
}

async function signedIn() {
  const cap = await capability();
  if (!cap.signedIn) throw new RepositoryError("Sign in to use the Intelligence Hub.", "validation");
  // The whole Hub is for executives and administrators: everything is refused without access.
  if (!cap.access) throw new RepositoryError("The Intelligence Hub is available to executives and administrators only.", "validation");
  return cap;
}

async function require(p: "publish" | "data") {
  const cap = await signedIn();
  if (!cap[p]) throw new RepositoryError(p === "publish" ? "Publishing needs the “publish reports & record insights” permission." : "Managing data needs the “manage datasets, sources & schedules” permission.", "validation");
  return cap;
}

function visible<T extends { sensitivity: Sensitivity }>(list: T[], cap: IntelCapability) {
  return list.filter((x) => canSee(x.sensitivity, cap));
}

async function log(kind: IntelActivity["kind"], title: string, subject: string, ok = true) {
  await activity.insert({ kind, title, subject, ok }, "ia");
}

/** Whether a given employee may receive something of this sensitivity. */
async function userCan(userId: ID, sensitivity: Sensitivity) {
  const u = (await users.all()).find((x) => x.id === userId && x.status === "active");
  if (!u) return false;
  const perms = new Set<Permission>((await roles.all()).find((r) => r.key === u.roleKey)?.permissions ?? []);
  return perms.has("intelligence.access") && canSee(sensitivity, { finance: perms.has("intelligence.finance"), workforce: perms.has("intelligence.workforce") });
}

/* Live LOGIC ONE figures (aggregates only, never individual records) ------------------------- */

async function moduleFigures() {
  const active = (await users.all()).filter((u) => u.status === "active").map((u) => u.id);
  const set = new Set(active);
  const assigned = (await assignments.all()).filter((a) => set.has(a.userId));
  const comp = await competence.all();
  const prog = await progress.all();
  const done = assigned.filter((a) => comp.some((c) => c.userId === a.userId && c.courseId === a.courseId && (c.status === "competent" || c.status === "completed")) || prog.some((p) => p.userId === a.userId && p.courseId === a.courseId && p.completedAt));
  const required = (await policies.all()).filter((p) => p.status === "active" && p.requiresAcknowledgement);
  const acks = await acknowledgements.all();
  const needed = required.length * active.length;
  const acked = required.reduce((n, p) => {
    const current = p.versions[p.versions.length - 1]?.id;
    return n + acks.filter((a) => a.policyId === p.id && a.policyVersionId === current && set.has(a.userId)).length;
  }, 0);
  return {
    learningAssigned: assigned.length,
    learningDone: done.length,
    learningCompletion: assigned.length ? Math.round((done.length / assigned.length) * 1000) / 10 : null,
    policiesRequired: needed,
    policiesAcked: acked,
    complianceCompletion: needed ? Math.round((acked / needed) * 1000) / 10 : null,
    required,
    acks,
    assigned,
    done,
    set,
  };
}

/** Datasets read live from LOGIC ONE modules (counts per course or policy — no personal data). */
async function moduleDatasets(): Promise<IntelDataset[]> {
  const f = await moduleFigures();
  const now = nowIso();
  const courseList = await courses.all();
  const learningRows = courseList
    .map((c) => {
      const a = f.assigned.filter((x) => x.courseId === c.id).length;
      const d = f.done.filter((x) => x.courseId === c.id).length;
      return [c.title, a, d, a ? Math.round((d / a) * 1000) / 10 : null] as (string | number | null)[];
    })
    .filter((r) => (r[1] as number) > 0);
  const complianceRows = f.required.map((p) => {
    const current = p.versions[p.versions.length - 1]?.id;
    const acked = f.acks.filter((a) => a.policyId === p.id && a.policyVersionId === current && f.set.has(a.userId)).length;
    return [p.title, f.set.size, acked, f.set.size ? Math.round((acked / f.set.size) * 1000) / 10 : null] as (string | number | null)[];
  });
  const kpiCounts = new Map<string, number>();
  for (const a of await kpiAgreements.all()) kpiCounts.set(a.status, (kpiCounts.get(a.status) ?? 0) + 1);
  const base = { domain: "people" as const, dataType: "Aggregated" as const, classification: "Internal" as const, sensitivity: "general" as const, refreshDays: 1, lastRefreshedAt: now, refreshes: [{ at: now, records: 0, ok: true, note: "Read live from LOGIC ONE" }], imports: [], status: "active" as const, createdAt: now, updatedAt: now };
  return [
    { ...base, id: "ds-learning", name: "Learning completion by course", description: "Assigned and completed courses, read live from LOGIC ONE Learning. Counts only.", sourceId: "src-learning", ownerUserId: "u-megan", columns: [{ name: "Course", type: "text" }, { name: "Assigned", type: "number" }, { name: "Completed", type: "number" }, { name: "Completion %", type: "number" }], rows: learningRows },
    { ...base, id: "ds-compliance", name: "Policy acknowledgements", description: "Required acknowledgements per active policy, read live from LOGIC ONE Compliance. Counts only.", sourceId: "src-compliance", ownerUserId: "u-ayesha", columns: [{ name: "Policy", type: "text" }, { name: "Required", type: "number" }, { name: "Acknowledged", type: "number" }, { name: "Completion %", type: "number" }], rows: complianceRows },
    { ...base, id: "ds-kpis", name: "KPI agreements by status", description: "How many KPI agreements are at each stage, read live from LOGIC ONE KPIs. No ratings.", sourceId: "src-kpis", ownerUserId: "u-lerato", dataType: "Reference", columns: [{ name: "Status", type: "text" }, { name: "Agreements", type: "number" }], rows: [...kpiCounts.entries()].map(([s, n]) => [s, n]) },
  ];
}

/* Repository ---------------------------------------------------------------------------------- */

export const mockIntelligenceRepository: IntelligenceRepository = {
  getCapability: () =>
    request(async () => {
      const { finance, workforce, publish, data } = await signedIn();
      return { finance, workforce, publish, data };
    }),
  getConfig: () =>
    request(async () => {
      await signedIn();
      return (await configs.all())[0]!;
    }),
  updateConfig: (patch) =>
    request(async () => {
      await require("data");
      const c = (await configs.all())[0]!;
      const next = await configs.patch(c.id, patch);
      await recordAudit("intelligence.config", "HubConfig", c.id, `Updated ${Object.keys(patch).join(", ")}`);
      return next;
    }),

  getBusinessData: () =>
    request(async (): Promise<BusinessData> => {
      const cap = await signedIn();
      const visibleMetrics = (Object.keys(METRICS) as MetricKey[]).filter((k) => canSee(METRICS[k].sensitivity, cap));
      const hidden = SERIES_METRICS.filter((k) => !visibleMetrics.includes(k));
      // Blank anything the viewer may not see, so restricted figures never leave the data layer.
      const raw = (await months.all()).sort((a, b) => a.month.localeCompare(b.month));
      const blankFields = new Set<string>();
      for (const k of hidden) {
        if (k === "operatingProfit" || k === "operatingMargin") continue;
        blankFields.add(k);
      }
      if (!cap.finance) ["revenue", "opex"].forEach((f) => blankFields.add(f));
      const masked = raw.map((m) => {
        const copy = { ...m } as BusinessMonth & Record<string, unknown>;
        for (const f of blankFields) copy[f] = Number.NaN;
        return copy as BusinessMonth;
      });
      const f = await moduleFigures();
      return { months: masked, visibleMetrics, learningCompletion: f.learningCompletion, complianceCompletion: f.complianceCompletion, learningAssigned: f.learningAssigned, policiesRequired: f.policiesRequired };
    }),

  listDashboards: () =>
    request(async () => {
      const cap = await signedIn();
      return visible(await dashboards.all(), cap).filter((d) => d.status !== "archived" || cap.data);
    }),
  updateDashboard: (id, patch) =>
    request(async () => {
      await require("data");
      if (patch.embedUrl && !/^https:\/\/(app\.powerbi\.com|[a-z0-9-]+\.powerbi\.com)\/\S+$/i.test(patch.embedUrl)) {
        throw new RepositoryError("Embedded dashboards must be Power BI links on app.powerbi.com (https).", "validation");
      }
      const d = await dashboards.patch(id, patch);
      await recordAudit("intelligence.dashboard", "IntelDashboard", id, `Updated ${d.title}`);
      return d;
    }),
  getUserState: () =>
    request(async () => {
      await signedIn();
      const userId = getMockActor();
      return (await userStates.all()).find((s) => s.userId === userId) ?? userStates.insert({ userId, pinnedDashboardIds: [], recent: [] }, "ius");
    }),
  setPinned: (dashboardId, pinned) =>
    request(async () => {
      const cap = await signedIn();
      const dash = (await dashboards.all()).find((d) => d.id === dashboardId);
      if (!dash || !canSee(dash.sensitivity, cap)) throw new RepositoryError("The requested record no longer exists.", "not-found");
      const state = await mockIntelligenceRepository.getUserState();
      const ids = pinned ? [...new Set([...state.pinnedDashboardIds, dashboardId])] : state.pinnedDashboardIds.filter((x) => x !== dashboardId);
      return userStates.patch(state.id, { pinnedDashboardIds: ids });
    }),
  recordView: (kind, id) =>
    request(async () => {
      const state = await mockIntelligenceRepository.getUserState();
      const recent = [{ kind, id, at: nowIso() }, ...state.recent.filter((r) => !(r.kind === kind && r.id === id))].slice(0, 20);
      await userStates.patch(state.id, { recent });
    }),

  listReports: () =>
    request(async () => {
      const cap = await signedIn();
      return visible(await reports.all(), cap).filter((r) => r.status === "published" || cap.publish);
    }),
  publishReport: (input, reportId) =>
    request(async () => {
      await require("publish");
      if (!input.title.trim()) throw new RepositoryError("Give the report a title.", "validation");
      if (!/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/.test(input.period)) throw new RepositoryError("Choose the reporting period.", "validation");
      let blobId: string | null = null;
      let fileName: string | null = null;
      if (input.documentId) {
        const doc = (await documents.all()).find((d) => d.id === input.documentId && !d.deletedAt);
        if (!doc) throw new RepositoryError("That document no longer exists.", "not-found");
        fileName = doc.name;
      } else if (input.file) {
        if (input.file.size > MAX_UPLOAD) throw new RepositoryError("Report files must be 10 MB or smaller.", "validation");
        if (!/^(application\/pdf|application\/vnd\.openxmlformats-officedocument\.(spreadsheetml|wordprocessingml)\.|text\/csv)/.test(input.file.type)) throw new RepositoryError("Upload a PDF, Word, Excel or CSV file.", "validation");
        blobId = createId("rb");
        await database.putBlob(blobId, input.file);
        fileName = input.file.name;
      }
      const me = getMockActor();
      if (reportId) {
        const current = await reports.find(reportId);
        const version = { id: createId("rv"), version: current.versions.length + 1, publishedAt: nowIso(), publishedBy: me, note: input.note?.trim() || "New edition", documentId: input.documentId ?? null, blobId, fileName };
        const next = await reports.patch(reportId, { ...input, title: input.title.trim(), versions: [...current.versions, version], status: "published" });
        await recordAudit("intelligence.report", "IntelReport", reportId, `Published version ${version.version} of ${next.title}`);
        return next;
      }
      const report = await reports.insert(
        {
          title: input.title.trim(),
          description: input.description.trim(),
          domain: input.domain,
          type: input.type,
          sensitivity: input.sensitivity,
          period: input.period,
          ownerUserId: me,
          status: "published",
          featured: false,
          headline: input.metrics[0] ?? null,
          metrics: input.metrics,
          versions: [{ id: createId("rv"), version: 1, publishedAt: nowIso(), publishedBy: me, note: input.note?.trim() || "First edition", documentId: input.documentId ?? null, blobId, fileName }],
          datasetIds: [],
          dashboardIds: [],
          sharedWith: [],
        },
        "rp",
      );
      await recordAudit("intelligence.report", "IntelReport", report.id, `Published ${report.title}`);
      return report;
    }),
  shareReport: (id, userIds) =>
    request(async () => {
      const cap = await signedIn();
      const report = await reports.find(id);
      if (!canSee(report.sensitivity, cap)) throw new RepositoryError("The requested record no longer exists.", "not-found");
      if (!cap.publish && report.ownerUserId !== getMockActor()) throw new RepositoryError("Only the report owner or a publisher can share it.", "validation");
      const refused: ID[] = [];
      const allowed: ID[] = [];
      for (const u of userIds) ((await userCan(u, report.sensitivity)) ? allowed : refused).push(u);
      const next = await reports.patch(id, { sharedWith: [...new Set([...report.sharedWith, ...allowed])] });
      const notifications = collection("notifications");
      for (const u of allowed) await notifications.insert({ userId: u, title: `${report.title} was shared with you`, body: "Open it in the Intelligence Hub.", href: `/intelligence/reports/${id}`, category: "system", read: false }, "ntf");
      await recordAudit("intelligence.share", "IntelReport", id, `Shared ${report.title} with ${allowed.length} ${allowed.length === 1 ? "person" : "people"}${refused.length ? `; refused ${refused.length} without access` : ""}`);
      return { report: next, refused };
    }),
  setReportStatus: (id, status) =>
    request(async () => {
      await require("publish");
      return reports.patch(id, { status });
    }),
  getReportFile: (reportId, versionId) =>
    request(async () => {
      const cap = await signedIn();
      const report = await reports.find(reportId);
      if (!canSee(report.sensitivity, cap)) throw new RepositoryError("You don't have access to this report.", "validation");
      const v = report.versions.find((x) => x.id === versionId);
      if (!v) return null;
      if (v.blobId) {
        const blob = await database.getBlob(v.blobId);
        return blob ? { blob, fileName: v.fileName ?? "report" } : null;
      }
      if (v.documentId) {
        const doc = (await documents.all()).find((d) => d.id === v.documentId);
        const blobId = doc?.versions[doc.versions.length - 1]?.blobId;
        const blob = blobId ? await database.getBlob(blobId) : undefined;
        return blob ? { blob, fileName: doc!.name } : null;
      }
      return null;
    }),

  listDatasets: () =>
    request(async () => {
      const cap = await signedIn();
      return visible([...(await datasets.all()), ...(await moduleDatasets())], cap).filter((d) => d.status === "active" || cap.data);
    }),
  importDataset: (input) =>
    request(async () => {
      await require("data");
      if (!input.name.trim()) throw new RepositoryError("Name the dataset.", "validation");
      if (!input.columns.length) throw new RepositoryError("The file has no columns.", "validation");
      if (!input.rows.length) throw new RepositoryError("The file has no data rows.", "validation");
      if (input.rows.length > MAX_ROWS) throw new RepositoryError(`The prototype imports up to ${MAX_ROWS} rows.`, "validation");
      if (input.rows.some((r) => r.length !== input.columns.length)) throw new RepositoryError("Every row needs the same number of columns as the header.", "validation");
      if ((await datasets.all()).some((d) => d.name.toLowerCase() === input.name.trim().toLowerCase())) throw new RepositoryError("A dataset with this name already exists.", "conflict");
      const now = nowIso();
      const ds = await datasets.insert(
        { ...input, name: input.name.trim(), sourceId: "src-uploads", ownerUserId: getMockActor(), refreshDays: 31, lastRefreshedAt: now, refreshes: [{ at: now, records: input.rows.length, ok: true, note: `Imported from ${input.fileName}` }], imports: [{ at: now, by: getMockActor(), fileName: input.fileName, records: input.rows.length }], status: "active" },
        "ds",
      );
      await log("dataset-added", "New dataset added", ds.name);
      await recordAudit("intelligence.dataset", "IntelDataset", ds.id, `Imported ${ds.name} (${ds.rows.length} rows)`);
      return ds;
    }),
  updateDataset: (id, patch) =>
    request(async () => {
      await require("data");
      const ds = await datasets.patch(id, patch);
      await log("metadata", "Dataset metadata updated", ds.name);
      return ds;
    }),
  refreshDataset: (id) =>
    request(async () => {
      await require("data");
      const ds = await datasets.find(id);
      const source = (await sources.all()).find((s) => s.id === ds.sourceId);
      if (source && source.status !== "connected") throw new RepositoryError(`${source.name} is ${source.status}. Reconnect it before refreshing.`, "validation");
      const now = nowIso();
      const next = await datasets.patch(id, { lastRefreshedAt: now, refreshes: [...ds.refreshes, { at: now, records: ds.rows.length, ok: true, note: "Manual refresh (simulated)" }] });
      await log("dataset-updated", "Dataset refreshed", ds.name);
      return next;
    }),

  listSources: () =>
    request(async () => {
      await signedIn();
      return sources.all();
    }),
  createSource: (input) =>
    request(async () => {
      await require("data");
      if (!input.name.trim()) throw new RepositoryError("Name the data source.", "validation");
      const now = nowIso();
      const s = await sources.insert({ ...input, name: input.name.trim(), status: "pending", mode: "simulated", ownerUserId: getMockActor(), lastRefreshAt: null, history: [{ at: now, event: "created", ok: true, message: "Registered. Credentials are entered by an administrator in the secure backend, never in the browser." }] }, "src");
      await log("source-connected", "New data source registered", s.name);
      await recordAudit("intelligence.source", "IntelSource", s.id, `Registered ${s.name}`);
      return s;
    }),
  sourceAction: (id, action) =>
    request(async () => {
      await require("data");
      const s = await sources.find(id);
      const now = nowIso();
      let patch: Partial<IntelSource> = {};
      let entry: IntelSource["history"][number];
      if (action === "test") {
        const ok = s.status === "connected" || s.mode === "module";
        entry = { at: now, event: "test", ok, message: ok ? (s.mode === "simulated" ? "Connection test passed (simulated)." : "Connection test passed.") : "Not connected yet. Ask the system owner to authorise the connection." };
      } else if (action === "refresh") {
        if (s.status !== "connected") throw new RepositoryError(`${s.name} is ${s.status}. It can't be refreshed.`, "validation");
        entry = { at: now, event: "refresh", ok: true, message: s.mode === "simulated" ? "Refreshed (simulated)." : "Refreshed." };
        patch = { lastRefreshAt: now };
        for (const d of (await datasets.all()).filter((x) => x.sourceId === id)) await datasets.patch(d.id, { lastRefreshedAt: now, refreshes: [...d.refreshes, { at: now, records: d.rows.length, ok: true, note: `Refreshed with ${s.name}` }] });
        await log("source-refresh", `${s.name} refreshed`, s.name);
      } else if (action === "pause") {
        entry = { at: now, event: "paused", ok: true, message: "Scheduled refreshes paused." };
        patch = { status: "paused" };
      } else if (action === "resume") {
        entry = { at: now, event: "resumed", ok: true, message: "Scheduled refreshes resumed." };
        patch = { status: "connected" };
      } else {
        entry = { at: now, event: "disconnected", ok: true, message: "Disconnected. Existing datasets keep their last data." };
        patch = { status: "disconnected" };
      }
      if (action !== "test" && action !== "refresh") await log("source-change", `Source ${action === "pause" ? "paused" : action === "resume" ? "resumed" : "disconnected"}`, s.name);
      await recordAudit("intelligence.source", "IntelSource", id, `${action} ${s.name}`);
      return sources.patch(id, { ...patch, history: [...s.history, entry] });
    }),

  listInsights: () =>
    request(async () => {
      const cap = await signedIn();
      const data = await mockIntelligenceRepository.getBusinessData();
      const raw = (await months.all()).sort((a, b) => a.month.localeCompare(b.month));
      const figures = { learningCompletion: data.learningCompletion, complianceCompletion: data.complianceCompletion, learningAssigned: data.learningAssigned, policiesRequired: data.policiesRequired };
      // Rules run on the full data; each finding carries its own sensitivity and is filtered below.
      const live = [...ruleInsights(raw, figures, raw.length - 1), ...ruleInsights(raw, { learningCompletion: null, complianceCompletion: null, learningAssigned: 0, policiesRequired: 0 }, raw.length - 2)];
      const stored = await insights.all();
      const storedIds = new Set(stored.map((i) => i.id));
      return visible([...stored, ...live.filter((i) => !storedIds.has(i.id))], cap);
    }),
  saveInsight: (input) =>
    request(async () => {
      await require("publish");
      for (const [k, v] of Object.entries({ title: input.title, whatHappened: input.whatHappened, impact: input.impact, action: input.action })) if (!String(v).trim()) throw new RepositoryError(`Fill in ${k === "whatHappened" ? "what happened" : k}.`, "validation");
      const { id, ...rest } = input;
      if (id) return insights.patch(id, rest);
      const saved = await insights.insert({ ...rest, origin: "analyst", authorUserId: getMockActor(), reviewStatus: "unreviewed" }, "in");
      await recordAudit("intelligence.insight", "IntelInsight", saved.id, `Recorded insight ${saved.title}`);
      return saved;
    }),
  generateInsights: (metric) =>
    request(async () => {
      await require("publish");
      const all = await mockIntelligenceRepository.listInsights();
      const latest = all.filter((i) => i.origin === "rule" && i.metric === metric).sort((a, b) => b.period.localeCompare(a.period))[0];
      if (!latest) return [];
      const list = await insights.all();
      const existing = list.find((i) => i.id === latest.id);
      if (existing) return [existing];
      const now = nowIso();
      const saved: IntelInsight = { ...latest, createdAt: now, updatedAt: now };
      await insights.save([...list, saved]);
      await recordAudit("intelligence.insight", "IntelInsight", saved.id, `Generated rule-based insight ${saved.title}`);
      return [saved];
    }),
  setInsightReview: (id, status) =>
    request(async () => {
      await require("publish");
      const stored = (await insights.all()).find((i) => i.id === id);
      if (stored) return insights.patch(id, { reviewStatus: status });
      // A live rule finding becomes a stored record once someone reviews it.
      const live = (await mockIntelligenceRepository.listInsights()).find((i) => i.id === id);
      if (!live) throw new RepositoryError("The requested record no longer exists.", "not-found");
      const rec = { ...live, reviewStatus: status, updatedAt: nowIso() };
      await insights.save([...(await insights.all()), rec]);
      return rec;
    }),

  listSchedules: () =>
    request(async () => {
      const cap = await signedIn();
      const visibleReports = new Set((await mockIntelligenceRepository.listReports()).map((r) => r.id));
      return (await schedules.all()).filter((s) => visibleReports.has(s.reportId) && (cap.data || s.recipients.includes(getMockActor()) || s.ownerUserId === getMockActor()));
    }),
  saveSchedule: (input) =>
    request(async () => {
      await require("data");
      if (!input.name.trim()) throw new RepositoryError("Name the schedule.", "validation");
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) throw new RepositoryError("Enter a delivery time like 08:00.", "validation");
      if (!input.recipients.length) throw new RepositoryError("Add at least one recipient.", "validation");
      const report = (await reports.all()).find((r) => r.id === input.reportId);
      if (!report) throw new RepositoryError("Choose a report.", "validation");
      const refused = [];
      for (const u of input.recipients) if (!(await userCan(u, report.sensitivity))) refused.push(u);
      if (refused.length) throw new RepositoryError(`${refused.length} ${refused.length === 1 ? "recipient isn't" : "recipients aren't"} allowed to see this report. Remove them or choose a report they can access.`, "validation");
      const { id, ...rest } = input;
      const saved = id ? await schedules.patch(id, { ...rest, name: rest.name.trim() }) : await schedules.insert({ ...rest, name: rest.name.trim(), ownerUserId: getMockActor(), runs: [] }, "sc");
      await recordAudit("intelligence.schedule", "IntelSchedule", saved.id, `${id ? "Updated" : "Created"} schedule ${saved.name}`);
      return saved;
    }),
  setScheduleStatus: (id, status) =>
    request(async () => {
      await require("data");
      const s = await schedules.patch(id, { status });
      await recordAudit("intelligence.schedule", "IntelSchedule", id, `Set ${s.name} to ${status}`);
      return s;
    }),
  runSchedule: (id) =>
    request(async () => {
      await require("data");
      const s = await schedules.find(id);
      const report = (await reports.all()).find((r) => r.id === s.reportId);
      const config = (await configs.all())[0]!;
      const now = nowIso();
      let run;
      if (!report || report.status !== "published") {
        run = { id: createId("run"), at: now, status: "failed" as const, delivered: 0, skipped: 0, message: "The report is no longer published.", manual: true };
      } else if (!config.automation.autoGenerate) {
        run = { id: createId("run"), at: now, status: "failed" as const, delivered: 0, skipped: 0, message: "Automated report generation is turned off.", manual: true };
      } else {
        let delivered = 0;
        let skipped = 0;
        const notifications = collection("notifications");
        for (const u of s.recipients) {
          // Permissions are re-checked at every run: someone may have lost access since.
          if (await userCan(u, report.sensitivity)) {
            delivered++;
            await notifications.insert({ userId: u, title: `${report.title} is ready`, body: `${s.name} — delivered in-app (no email sent in the prototype).`, href: `/intelligence/reports/${report.id}`, category: "system", read: false }, "ntf");
          } else skipped++;
        }
        run = { id: createId("run"), at: now, status: "success" as const, delivered, skipped, message: `Generated and delivered in-app to ${delivered} ${delivered === 1 ? "person" : "people"}${skipped ? `; ${skipped} skipped without access` : ""}. No email was sent (simulated).`, manual: true };
      }
      await recordAudit("intelligence.schedule", "IntelSchedule", id, `Ran ${s.name}: ${run.status}`);
      return schedules.patch(id, { runs: [...s.runs, run] });
    }),
  deleteSchedule: (id) =>
    request(async () => {
      await require("data");
      const s = await schedules.find(id);
      await schedules.remove(id);
      await recordAudit("intelligence.schedule", "IntelSchedule", id, `Deleted schedule ${s.name}`);
    }),

  listActivity: () =>
    request(async () => {
      await signedIn();
      return (await activity.all()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }),
};
