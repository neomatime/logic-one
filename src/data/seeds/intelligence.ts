import type { BusinessMonth, HubConfig, IntelActivity, IntelDashboard, IntelDataset, IntelInsight, IntelReport, IntelSchedule, IntelSource, IntelUserState } from "@/types/intelligence";
import { type SeedClock, stamp } from "../factories";
import { DEMO_ORG_ID } from "./explore-organisation";
import { CURRENT_USER_ID } from "./people";

const MONTHS = 18;
const pad = (n: number) => String(n).padStart(2, "0");
const ym = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
/** Deterministic wobble in [-1, 1] so the series look real but are repeatable. */
const wobble = (i: number, salt: number) => (((i * 37 + salt * 17) % 23) - 11) / 11;
const r = (n: number, step = 1000) => Math.round(n / step) * step;

/**
 * Intelligence Hub sample data. Finance, HR, CRM, procurement and telematics figures are
 * SIMULATED stand-ins for systems that are not connected in the prototype. They are built
 * once, month by month, so every total and percentage the Hub shows is calculated from them.
 */
export function seedIntelligence(clock: SeedClock) {
  // 18 complete months, ending last month.
  const first = new Date(clock.now.getFullYear(), clock.now.getMonth() - MONTHS, 1);
  const businessMonths: BusinessMonth[] = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(first.getFullYear(), first.getMonth() + i, 1);
    const last = i === MONTHS - 1;
    const revenue = r(14_200_000 * (1 + 0.016 * i) * (1 + 0.025 * wobble(i, 1)) * (last ? 1.05 : 1));
    const opex = r(revenue * (0.735 - 0.0025 * i + 0.012 * wobble(i, 2)) * (last ? 0.985 : 1));
    const budget = r(1_850_000 + 15_000 * i);
    const headcount = 118 + Math.round(i * 0.6) + (last ? 1 : 0);
    return {
      id: `bm-${ym(d)}`,
      month: ym(d),
      revenue,
      opex,
      headcount,
      hires: 2 + ((i * 3) % 4),
      leavers: 1 + ((i * 5) % 3),
      procurementBudget: budget,
      procurementSpend: last ? r(budget * 1.067) : r(budget * (0.97 + 0.04 * wobble(i, 3))),
      pipeline: r(9_400_000 * (1 + 0.02 * i) * (1 + 0.04 * wobble(i, 4)) * (last ? 1.09 : 1)),
      newClients: 2 + ((i * 7) % 4),
      utilisation: Math.round((79 + 0.4 * i + 2.5 * wobble(i, 5)) * 10) / 10,
      onTimeDelivery: Math.round((93.5 + 1.6 * wobble(i, 6) - (last ? 1.2 : 0)) * 10) / 10,
      shipments: 410 + i * 6 + Math.round(20 * wobble(i, 7)),
      fleetUtilisation: Math.round((76 + 4 * wobble(i, 8)) * 10) / 10,
      ...stamp(clock, (MONTHS - i) * 30),
    };
  });
  const latest = businessMonths[MONTHS - 1]!;
  const refreshed = (daysAgo: number, hour = 6) => clock.iso(-daysAgo, hour, 15);

  /* Sources -------------------------------------------------------------------------- */
  const src = (id: string, name: string, type: IntelSource["type"], category: IntelSource["category"], mode: IntelSource["mode"], status: IntelSource["status"], owner: string, refreshFrequency: IntelSource["refreshFrequency"], description: string, lastDays: number | null): IntelSource => ({
    id,
    name,
    type,
    category,
    mode,
    status,
    ownerUserId: owner,
    refreshFrequency,
    description,
    lastRefreshAt: lastDays === null ? null : refreshed(lastDays),
    history:
      lastDays === null
        ? [{ at: clock.iso(-3, 10), event: "created", ok: true, message: "Registered. Waiting for the connection to be authorised." }]
        : [
            { at: clock.iso(-200, 9), event: "connected", ok: true, message: mode === "module" ? "Reading LOGIC ONE records directly." : "Connection set up (simulated)." },
            ...(id === "src-fleet" ? [{ at: clock.iso(-12, 7), event: "error" as const, ok: false, message: "Refresh failed: the provider rejected the request (simulated timeout)." }, { at: clock.iso(-11, 9), event: "resolved" as const, ok: true, message: "Retried successfully after the provider recovered." }] : []),
            { at: refreshed(lastDays), event: "refresh", ok: true, message: "Refreshed successfully." },
          ],
    ...stamp(clock, 200),
  });
  const intelSources: IntelSource[] = [
    src("src-finance", "Finance system", "ERP / finance", "finance", "simulated", "connected", "u-ayesha", "daily", "General ledger, revenue and expenditure. Simulated until the finance system is connected.", 0),
    src("src-hris", "HR information system", "HR system", "people", "simulated", "connected", "u-lerato", "daily", "Headcount, joiners and leavers. Simulated until the HR system is connected.", 1),
    src("src-procurement", "Procurement system", "Procurement", "procurement", "simulated", "connected", "u-ayesha", "daily", "Purchase orders, spend and budgets. Simulated.", 0),
    src("src-crm", "CRM", "CRM", "commercial", "simulated", "connected", "u-tumi", "daily", "Opportunities, pipeline and new clients. Simulated.", 1),
    src("src-projects", "HiVE", "Project tool", "operations", "simulated", "pending", "u-john", "daily", "Project delivery and resource planning. Awaiting HiVE integration; figures are simulated.", null),
    src("src-fleet", "Fleet telematics", "Telematics", "logistics", "simulated", "connected", "u-palesa", "hourly", "Deliveries, routes and vehicle utilisation. Simulated.", 0),
    src("src-learning", "LOGIC ONE Learning", "LOGIC ONE module", "platform", "module", "connected", "u-megan", "hourly", "Course assignments and completion, read live from LOGIC ONE.", 0),
    src("src-compliance", "LOGIC ONE Compliance", "LOGIC ONE module", "platform", "module", "connected", "u-ayesha", "hourly", "Policy acknowledgements, read live from LOGIC ONE.", 0),
    src("src-kpis", "LOGIC ONE KPIs", "LOGIC ONE module", "platform", "module", "connected", "u-lerato", "daily", "KPI agreement status counts, read live from LOGIC ONE.", 0),
    src("src-uploads", "File imports", "File import", "platform", "manual", "connected", CURRENT_USER_ID, "manual", "CSV files uploaded to the Data Library.", 5),
  ];

  /* Datasets: rows come from the same monthly records ------------------------------------- */
  const rowsFrom = (fields: (keyof BusinessMonth)[]): IntelDataset["rows"] => businessMonths.map((m) => [m.month, ...fields.map((f) => m[f] as number)]);
  const ds = (id: string, name: string, description: string, domain: IntelDataset["domain"], dataType: IntelDataset["dataType"], classification: IntelDataset["classification"], sensitivity: IntelDataset["sensitivity"], sourceId: string, owner: string, columns: IntelDataset["columns"], rows: IntelDataset["rows"], refreshDays: number, lastDays: number): IntelDataset => ({
    id,
    name,
    description,
    domain,
    dataType,
    classification,
    sensitivity,
    sourceId,
    ownerUserId: owner,
    columns,
    rows,
    refreshDays,
    lastRefreshedAt: refreshed(lastDays),
    refreshes: [3, 2, 1].map((k) => ({ at: refreshed(lastDays + k * refreshDays), records: rows.length - (k === 3 ? 1 : 0), ok: true, note: "Scheduled refresh" })).concat([{ at: refreshed(lastDays), records: rows.length, ok: true, note: "Scheduled refresh" }]),
    imports: [],
    status: "active",
    ...stamp(clock, 180),
  });
  const monthCol = { name: "Month", type: "date" as const };
  const logisticsRows = rowsFrom(["shipments", "onTimeDelivery", "fleetUtilisation"]);
  // Two telematics gaps keep this dataset "in review" until the provider backfills them.
  logisticsRows[3]![3] = null;
  logisticsRows[9]![2] = null;
  const intelDatasets: IntelDataset[] = [
    ds("ds-finance", "Financial performance (monthly)", "Revenue and operating expenditure by month.", "finance", "Aggregated", "Confidential", "finance", "src-finance", "u-ayesha", [monthCol, { name: "Revenue", type: "number" }, { name: "Operating expenditure", type: "number" }], rowsFrom(["revenue", "opex"]), 31, 0),
    ds("ds-headcount", "Employee headcount & movement", "Month-end headcount, joiners and leavers. Counts only — no personal data.", "people", "Aggregated", "Confidential", "workforce", "src-hris", "u-lerato", [monthCol, { name: "Headcount", type: "number" }, { name: "Hires", type: "number" }, { name: "Leavers", type: "number" }], rowsFrom(["headcount", "hires", "leavers"]), 31, 1),
    ds("ds-procurement", "Procurement spend vs budget", "Committed purchasing spend against approved budget.", "procurement", "Aggregated", "Confidential", "finance", "src-procurement", "u-ayesha", [monthCol, { name: "Spend", type: "number" }, { name: "Budget", type: "number" }], rowsFrom(["procurementSpend", "procurementBudget"]), 31, 0),
    ds("ds-commercial", "Commercial pipeline", "Weighted pipeline value and new clients.", "commercial", "Performance", "Confidential", "finance", "src-crm", "u-tumi", [monthCol, { name: "Pipeline", type: "number" }, { name: "New clients", type: "number" }], rowsFrom(["pipeline", "newClients"]), 31, 1),
    ds("ds-operations", "Operations efficiency metrics", "Resource utilisation across delivery teams.", "operations", "Performance", "Internal", "general", "src-projects", "u-john", [monthCol, { name: "Utilisation %", type: "number" }], rowsFrom(["utilisation"]), 31, 2),
    ds("ds-logistics", "Logistics & distribution", "Deliveries, on-time rate and fleet utilisation.", "logistics", "Transactional", "Internal", "general", "src-fleet", "u-palesa", [monthCol, { name: "Deliveries", type: "number" }, { name: "On-time %", type: "number" }, { name: "Fleet utilisation %", type: "number" }], logisticsRows, 31, 0),
  ];

  /* Dashboards --------------------------------------------------------------------------- */
  const w = (id: string, title: string, metrics: IntelDashboard["widgets"][number]["metrics"], chart: IntelDashboard["widgets"][number]["chart"]) => ({ id, title, metrics, chart });
  const dash = (id: string, title: string, description: string, domain: IntelDashboard["domain"], sensitivity: IntelDashboard["sensitivity"], headline: IntelDashboard["headline"], widgets: IntelDashboard["widgets"], sourceIds: string[], datasetIds: string[], owner: string): IntelDashboard => ({ id, title, description, domain, sensitivity, headline, widgets, sourceIds, datasetIds, ownerUserId: owner, embedUrl: null, status: "live", ...stamp(clock, 120) });
  const intelDashboards: IntelDashboard[] = [
    dash("db-executive", "Executive performance", "A consolidated view of revenue, profitability, workforce and delivery.", "executive", "finance", "revenue", [w("w1", "Revenue and expenditure", ["revenue", "opex"], "line"), w("w2", "Operating profit", ["operatingProfit"], "bar"), w("w3", "Headline figures", ["operatingMargin", "utilisation", "onTimeDelivery"], "kpi")], ["src-finance", "src-projects", "src-fleet"], ["ds-finance", "ds-operations", "ds-logistics"], CURRENT_USER_ID),
    dash("db-finance", "Financial performance", "Revenue, expenditure, margin and profitability trends.", "finance", "finance", "operatingProfit", [w("w1", "Revenue and expenditure", ["revenue", "opex"], "area"), w("w2", "Operating margin", ["operatingMargin"], "line"), w("w3", "Monthly figures", ["revenue", "opex", "operatingProfit"], "table")], ["src-finance"], ["ds-finance"], "u-ayesha"),
    dash("db-workforce", "Workforce", "Headcount, joiners and leavers across the organisation.", "people", "workforce", "headcount", [w("w1", "Headcount", ["headcount"], "line"), w("w2", "Joiners and leavers", ["hires", "leavers"], "bar")], ["src-hris"], ["ds-headcount"], "u-lerato"),
    dash("db-learning", "Learning & compliance", "Course completion and policy acknowledgement, live from LOGIC ONE.", "people", "general", "learningCompletion", [w("w1", "Completion", ["learningCompletion", "complianceCompletion"], "kpi")], ["src-learning", "src-compliance"], ["ds-learning", "ds-compliance"], "u-megan"),
    dash("db-procurement", "Procurement", "Spend against budget and purchasing trends.", "procurement", "finance", "procurementSpend", [w("w1", "Spend vs budget", ["procurementSpend", "procurementBudget"], "bar")], ["src-procurement"], ["ds-procurement"], "u-ayesha"),
    dash("db-commercial", "Commercial", "Pipeline value and new client growth.", "commercial", "finance", "pipeline", [w("w1", "Pipeline", ["pipeline"], "area"), w("w2", "New clients", ["newClients"], "bar")], ["src-crm"], ["ds-commercial"], "u-tumi"),
    dash("db-operations", "Operations", "Resource utilisation and delivery capacity.", "operations", "general", "utilisation", [w("w1", "Utilisation", ["utilisation"], "line")], ["src-projects"], ["ds-operations"], CURRENT_USER_ID),
    dash("db-logistics", "Logistics", "Deliveries, on-time performance and fleet use.", "logistics", "general", "onTimeDelivery", [w("w1", "On-time delivery", ["onTimeDelivery"], "line"), w("w2", "Deliveries", ["shipments"], "bar"), w("w3", "Fleet utilisation", ["fleetUtilisation"], "line")], ["src-fleet"], ["ds-logistics"], "u-palesa"),
  ];

  /* Reports -------------------------------------------------------------------------------- */
  const prevMonth = businessMonths[MONTHS - 2]!.month;
  const quarter = (m: string) => `${m.slice(0, 4)}-Q${Math.ceil(Number(m.slice(5)) / 3)}`;
  const rep = (id: string, title: string, description: string, domain: IntelReport["domain"], type: IntelReport["type"], sensitivity: IntelReport["sensitivity"], period: string, owner: string, metrics: IntelReport["metrics"], featured: boolean, daysAgo: number, extra: Partial<IntelReport> = {}): IntelReport => ({
    id,
    title,
    description,
    domain,
    type,
    sensitivity,
    period,
    ownerUserId: owner,
    status: "published",
    featured,
    headline: metrics[0] ?? null,
    metrics,
    versions: [{ id: `${id}-v1`, version: 1, publishedAt: clock.iso(-daysAgo, 9), publishedBy: owner, note: "First edition", documentId: null, blobId: null, fileName: null }],
    datasetIds: [],
    dashboardIds: [],
    sharedWith: [],
    ...stamp(clock, daysAgo),
    ...extra,
  });
  const intelReports: IntelReport[] = [
    rep("rp-financial", "Monthly financial report", "Revenue, expenditure, profit and margin for the month.", "finance", "financial", "finance", latest.month, "u-ayesha", ["revenue", "opex", "operatingProfit", "operatingMargin"], true, 1, { datasetIds: ["ds-finance"], dashboardIds: ["db-finance"] }),
    rep("rp-financial-prev", "Monthly financial report", "Revenue, expenditure, profit and margin for the month.", "finance", "financial", "finance", prevMonth, "u-ayesha", ["revenue", "opex", "operatingProfit", "operatingMargin"], false, 31, { datasetIds: ["ds-finance"], dashboardIds: ["db-finance"] }),
    rep("rp-workforce", "Workforce report", "Headcount, joiners, leavers and learning completion.", "people", "workforce", "workforce", latest.month, "u-lerato", ["headcount", "hires", "leavers"], true, 2, { datasetIds: ["ds-headcount"], dashboardIds: ["db-workforce"] }),
    rep("rp-procurement", "Procurement summary", "Spend against budget and the largest variances.", "procurement", "procurement", "finance", latest.month, "u-ayesha", ["procurementSpend", "procurementBudget"], true, 2, { datasetIds: ["ds-procurement"], dashboardIds: ["db-procurement"] }),
    rep("rp-executive", "Executive business summary", "One-page summary of the month for the leadership team.", "executive", "executive", "finance", latest.month, CURRENT_USER_ID, ["revenue", "operatingProfit", "utilisation", "onTimeDelivery"], false, 1, { datasetIds: ["ds-finance", "ds-operations"], dashboardIds: ["db-executive"] }),
    rep("rp-operations", "Operations summary", "Utilisation and delivery capacity across teams.", "operations", "operational", "general", latest.month, CURRENT_USER_ID, ["utilisation"], false, 3, { datasetIds: ["ds-operations"], dashboardIds: ["db-operations"] }),
    rep("rp-logistics", "Logistics performance", "Deliveries, on-time rate and fleet utilisation.", "logistics", "logistics", "general", latest.month, "u-palesa", ["onTimeDelivery", "shipments", "fleetUtilisation"], false, 3, { datasetIds: ["ds-logistics"], dashboardIds: ["db-logistics"] }),
    rep("rp-commercial", "Commercial growth report", "Pipeline and client growth.", "commercial", "commercial", "finance", latest.month, "u-tumi", ["pipeline", "newClients"], false, 4, { datasetIds: ["ds-commercial"], dashboardIds: ["db-commercial"] }),
    // An existing LOGIC ONE document, referenced rather than copied.
    rep("rp-compliance-q3", "Quarterly compliance assessment", "Compliance assessment findings for the quarter.", "people", "compliance", "general", quarter(clock.iso(-75).slice(0, 7)), "u-ayesha", ["complianceCompletion"], false, 58, { versions: [{ id: "rp-compliance-q3-v1", version: 1, publishedAt: clock.iso(-58, 9), publishedBy: "u-ayesha", note: "Published from Documents", documentId: "doc-26", blobId: null, fileName: "Q3 Compliance Assessment Report.pdf" }] }),
  ];

  /* Analyst and AI insights (rule-based ones are calculated live) ------------------------------- */
  const intelInsights: IntelInsight[] = [
    { id: "in-analyst-1", title: "Consolidate supplier contracts", kind: "opportunity", origin: "analyst", domain: "procurement", metric: "procurementSpend", period: latest.month, sensitivity: "finance", impactLevel: "medium", datasetId: "ds-procurement", authorUserId: "u-ayesha", reviewStatus: "reviewed",
      whatHappened: "Spend is spread across many suppliers for similar equipment.", why: "Purchases are approved site by site, so volume discounts are not negotiated centrally.", impact: "A framework agreement could reduce equipment costs.", evidence: [{ label: "Months over budget (last 6)", value: String(businessMonths.slice(-6).filter((m) => m.procurementSpend > m.procurementBudget).length) }], action: "Propose a framework agreement for the top equipment categories.", ...stamp(clock, 4) },
    { id: "in-ai-1", title: "Delivery capacity may limit Q1 growth", kind: "risk", origin: "ai-suggestion", domain: "operations", metric: "utilisation", period: latest.month, sensitivity: "general", impactLevel: "medium", datasetId: "ds-operations", authorUserId: null, reviewStatus: "unreviewed",
      whatHappened: `Utilisation has risen for most of the last six months and was ${latest.utilisation.toFixed(1)}% last month.`, why: "Suggested link (unverified): a growing pipeline with flat delivery headcount.", impact: "If the trend continues, new work could be delayed.", evidence: [{ label: "Utilisation (last month)", value: `${latest.utilisation.toFixed(1)}%` }], action: "Ask Operations to validate this before acting on it.", ...stamp(clock, 1) },
  ];

  /* Schedules -------------------------------------------------------------------------------- */
  const run = (id: string, daysAgo: number, time: string, status: "success" | "failed", delivered: number, message = "Delivered (simulated — no email sent)") => {
    const [h, m] = time.split(":").map(Number);
    return { id, at: clock.iso(-daysAgo, h, m), status, delivered, skipped: 0, message, manual: false };
  };
  const sched = (id: string, name: string, reportId: string, frequency: IntelSchedule["frequency"], startDaysAgo: number, time: string, recipients: string[], status: IntelSchedule["status"], runs: IntelSchedule["runs"], owner = CURRENT_USER_ID, format: IntelSchedule["format"] = "pdf"): IntelSchedule => ({
    id, name, reportId, frequency, startDate: clock.iso(-startDaysAgo, 0), time, timeZone: "Africa/Johannesburg", periodRule: "previous-period", recipients, delivery: "email", format, notifyOnFailure: true, status, ownerUserId: owner, runs, ...stamp(clock, startDaysAgo),
  });
  // Recipients must have Hub access (executives and administrators); in the demo that's the system administrator.
  const intelSchedules: IntelSchedule[] = [
    sched("sc-financial", "Monthly financial pack", "rp-financial", "monthly", 400, "08:00", [CURRENT_USER_ID], "active", [run("r1", 62, "08:00", "success", 1), run("r2", 31, "08:00", "success", 1)]),
    sched("sc-workforce", "Monthly workforce report", "rp-workforce", "monthly", 300, "08:00", [CURRENT_USER_ID], "active", [run("r1", 30, "08:00", "success", 1)], "u-lerato"),
    sched("sc-procurement", "Monthly procurement summary", "rp-procurement", "monthly", 280, "08:00", [CURRENT_USER_ID], "active", [run("r1", 29, "08:00", "success", 1)], "u-ayesha"),
    sched("sc-operations", "Weekly operations summary", "rp-operations", "weekly", 200, "07:30", [CURRENT_USER_ID], "active", [run("r1", 13, "07:30", "success", 1), run("r2", 6, "07:30", "failed", 0, "Generation failed: the HiVE source was unavailable (simulated).")]),
    sched("sc-logistics", "Weekly logistics performance", "rp-logistics", "weekly", 180, "07:00", [CURRENT_USER_ID], "active", [run("r1", 4, "07:00", "success", 1)], "u-palesa"),
    sched("sc-executive", "Weekly executive summary", "rp-executive", "weekly", 150, "07:00", [CURRENT_USER_ID], "paused", [run("r1", 20, "07:00", "success", 1)]),
    sched("sc-commercial", "Quarterly commercial review", "rp-commercial", "quarterly", 365, "09:00", [CURRENT_USER_ID], "active", [run("r1", 70, "09:00", "success", 1)], "u-tumi", "xlsx"),
  ];

  /* Config, user state and activity ----------------------------------------------------------- */
  const hubConfigs: HubConfig[] = [
    {
      id: "hub-config",
      orgId: DEMO_ORG_ID,
      domains: [
        { id: "finance", label: "Finance", description: "Financial performance, budgets and cost management.", visible: true },
        { id: "people", label: "Human Resources", description: "Workforce, learning and compliance.", visible: true },
        { id: "procurement", label: "Procurement", description: "Spend, suppliers and purchasing.", visible: true },
        { id: "commercial", label: "Commercial", description: "Pipeline and client growth.", visible: true },
        { id: "operations", label: "Operations", description: "Utilisation and delivery capacity.", visible: true },
        { id: "logistics", label: "Logistics", description: "Deliveries and fleet performance.", visible: true },
      ],
      automation: { autoGenerate: true, emailDistribution: true, failureNotifications: true },
      templates: [
        { id: "tpl-pdf", name: "Standard PDF pack", description: "Cover page, headline figures and charts.", format: "pdf", isDefault: true },
        { id: "tpl-xlsx", name: "Data extract", description: "The report's figures as a spreadsheet.", format: "xlsx", isDefault: false },
        { id: "tpl-csv", name: "CSV extract", description: "Plain figures for other tools.", format: "csv", isDefault: false },
      ],
      ...stamp(clock, 200),
    },
  ];
  const intelUserStates: IntelUserState[] = [
    { id: `ius-${CURRENT_USER_ID}`, userId: CURRENT_USER_ID, pinnedDashboardIds: ["db-executive", "db-finance", "db-workforce"], recent: [{ kind: "dashboard", id: "db-executive", at: clock.iso(0, 8, 20) }, { kind: "dashboard", id: "db-operations", at: clock.iso(-1, 15) }, { kind: "report", id: "rp-financial", at: clock.iso(0, 8, 40) }, { kind: "report", id: "rp-operations", at: clock.iso(-1, 16) }], ...stamp(clock, 30) },
  ];
  const act = (id: string, kind: IntelActivity["kind"], title: string, subject: string, daysAgo: number, hour: number, ok = true): IntelActivity => ({ id, kind, title, subject, ok, createdAt: clock.iso(-daysAgo, hour), updatedAt: clock.iso(-daysAgo, hour) });
  const intelActivity: IntelActivity[] = [
    act("ia-1", "source-refresh", "Finance system refreshed", "Finance system", 0, 6),
    act("ia-2", "dataset-updated", "Dataset updated", "Financial performance (monthly)", 0, 6),
    act("ia-3", "quality-check", "Data quality check found gaps", "Logistics & distribution", 0, 7, false),
    act("ia-4", "source-connected", "Data source registered", "HiVE", 3, 10),
    act("ia-5", "metadata", "Dataset description updated", "Employee headcount & movement", 6, 11),
    act("ia-6", "source-error", "Refresh failed", "Fleet telematics", 12, 7, false),
    act("ia-7", "source-resolved", "Refresh issue resolved", "Fleet telematics", 11, 9),
  ];

  return { businessMonths, intelSources, intelDatasets, intelDashboards, intelReports, intelInsights, intelSchedules, hubConfigs, intelUserStates, intelActivity };
}
