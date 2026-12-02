/**
 * The Intelligence Hub's single calculation layer. Every page reads figures from here,
 * so a number is calculated one way and reconciles everywhere it appears.
 */
import type { BusinessMonth, Frequency, IntelDataset, IntelInsight, IntelSchedule, MetricDefinition, MetricKey, QualityRun, Sensitivity } from "@/types/intelligence";

export const METRICS: Record<MetricKey, MetricDefinition> = {
  revenue: { key: "revenue", label: "Revenue", unit: "zar", domain: "finance", sensitivity: "finance", higherIsBetter: true, description: "Invoiced revenue for the month.", source: "Finance system (simulated)" },
  opex: { key: "opex", label: "Operating expenditure", unit: "zar", domain: "finance", sensitivity: "finance", higherIsBetter: false, description: "Operating costs for the month.", source: "Finance system (simulated)" },
  operatingProfit: { key: "operatingProfit", label: "Operating profit", unit: "zar", domain: "finance", sensitivity: "finance", higherIsBetter: true, description: "Revenue minus operating expenditure.", source: "Calculated from revenue and expenditure" },
  operatingMargin: { key: "operatingMargin", label: "Operating margin", unit: "pct", domain: "finance", sensitivity: "finance", higherIsBetter: true, description: "Operating profit as a share of revenue.", source: "Calculated from revenue and expenditure" },
  headcount: { key: "headcount", label: "Active employees", unit: "count", domain: "people", sensitivity: "workforce", higherIsBetter: true, description: "Employees on payroll at month end.", source: "HR system (simulated)" },
  hires: { key: "hires", label: "New hires", unit: "count", domain: "people", sensitivity: "workforce", higherIsBetter: true, description: "Employees who joined in the month.", source: "HR system (simulated)" },
  leavers: { key: "leavers", label: "Leavers", unit: "count", domain: "people", sensitivity: "workforce", higherIsBetter: false, description: "Employees who left in the month.", source: "HR system (simulated)" },
  procurementSpend: { key: "procurementSpend", label: "Procurement spend", unit: "zar", domain: "procurement", sensitivity: "finance", higherIsBetter: false, description: "Committed purchasing spend.", source: "Procurement system (simulated)" },
  procurementBudget: { key: "procurementBudget", label: "Procurement budget", unit: "zar", domain: "procurement", sensitivity: "finance", higherIsBetter: true, description: "Approved monthly purchasing budget.", source: "Procurement system (simulated)" },
  pipeline: { key: "pipeline", label: "Sales pipeline", unit: "zar", domain: "commercial", sensitivity: "finance", higherIsBetter: true, description: "Weighted value of open opportunities.", source: "CRM (simulated)" },
  newClients: { key: "newClients", label: "New clients", unit: "count", domain: "commercial", sensitivity: "general", higherIsBetter: true, description: "Clients signed in the month.", source: "CRM (simulated)" },
  utilisation: { key: "utilisation", label: "Resource utilisation", unit: "pct", domain: "operations", sensitivity: "general", higherIsBetter: true, description: "Planned hours as a share of available hours.", source: "Project tool (simulated)" },
  onTimeDelivery: { key: "onTimeDelivery", label: "On-time delivery", unit: "pct", domain: "logistics", sensitivity: "general", higherIsBetter: true, description: "Deliveries completed by the promised date.", source: "Telematics (simulated)" },
  shipments: { key: "shipments", label: "Deliveries", unit: "count", domain: "logistics", sensitivity: "general", higherIsBetter: true, description: "Deliveries completed in the month.", source: "Telematics (simulated)" },
  fleetUtilisation: { key: "fleetUtilisation", label: "Fleet utilisation", unit: "pct", domain: "logistics", sensitivity: "general", higherIsBetter: true, description: "Vehicle hours in use as a share of available hours.", source: "Telematics (simulated)" },
  learningCompletion: { key: "learningCompletion", label: "Learning completion", unit: "pct", domain: "people", sensitivity: "general", higherIsBetter: true, description: "Assigned courses completed or passed.", source: "LOGIC ONE Learning (live records)" },
  complianceCompletion: { key: "complianceCompletion", label: "Policy acknowledgement", unit: "pct", domain: "people", sensitivity: "general", higherIsBetter: true, description: "Required policy acknowledgements completed.", source: "LOGIC ONE Compliance (live records)" },
};

/** Metrics with monthly history (the two LOGIC ONE metrics are current snapshots). */
export const SERIES_METRICS = (Object.keys(METRICS) as MetricKey[]).filter((k) => k !== "learningCompletion" && k !== "complianceCompletion");

/* Access ---------------------------------------------------------------------------- */

export type Capability = { finance: boolean; workforce: boolean };

export function canSee(sensitivity: Sensitivity, cap: Capability) {
  return sensitivity === "general" || (sensitivity === "finance" && cap.finance) || (sensitivity === "workforce" && cap.workforce);
}

export const SENSITIVITY_LABEL: Record<Sensitivity, string> = { general: "All employees", finance: "Financial", workforce: "Workforce" };

/* Values ---------------------------------------------------------------------------- */

export function value(m: BusinessMonth, key: MetricKey): number {
  switch (key) {
    case "operatingProfit":
      return m.revenue - m.opex;
    case "operatingMargin":
      return m.revenue ? ((m.revenue - m.opex) / m.revenue) * 100 : 0;
    case "learningCompletion":
    case "complianceCompletion":
      return NaN;
    default:
      return m[key];
  }
}

export function series(months: BusinessMonth[], key: MetricKey) {
  return months.map((m) => ({ month: m.month, value: value(m, key) }));
}

export type Period = "3m" | "6m" | "12m";
export const PERIOD_LABEL: Record<Period, string> = { "3m": "Last 3 months", "6m": "Last 6 months", "12m": "Last 12 months" };
export const periodMonths = (p: Period) => ({ "3m": 3, "6m": 6, "12m": 12 })[p];

/** The last `n` months, oldest first. */
export function window<T>(months: T[], n: number) {
  return months.slice(Math.max(0, months.length - n));
}

/** Percentage change, rounded to one decimal. Null when the base is zero. */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export interface MetricSnapshot {
  key: MetricKey;
  current: number;
  previous: number;
  change: number | null;
  /** True when the change is good news for this metric. */
  good: boolean | null;
  month: string;
  previousMonth: string;
}

/** Latest month against the month before. */
export function snapshot(months: BusinessMonth[], key: MetricKey): MetricSnapshot | null {
  if (months.length < 2) return null;
  const cur = months[months.length - 1]!;
  const prev = months[months.length - 2]!;
  const current = value(cur, key);
  const previous = value(prev, key);
  const change = key === "operatingMargin" || METRICS[key].unit === "pct" ? Math.round((current - previous) * 10) / 10 : pctChange(current, previous);
  const good = change === null || change === 0 ? null : (change > 0) === METRICS[key].higherIsBetter;
  return { key, current, previous, change, good, month: cur.month, previousMonth: prev.month };
}

export function formatValue(key: MetricKey, v: number) {
  if (Number.isNaN(v)) return "—";
  const unit = METRICS[key].unit;
  if (unit === "pct") return `${v.toFixed(1)}%`;
  if (unit === "count") return Math.round(v).toLocaleString("en-ZA");
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `R${(v / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `R${Math.round(v / 1_000)}k`;
  return `R${Math.round(v)}`;
}

/** "+8.2%" or "+1.3 pts" for percentage metrics. */
export function formatChange(key: MetricKey, change: number | null) {
  if (change === null) return "—";
  const sign = change > 0 ? "+" : "";
  return METRICS[key].unit === "pct" ? `${sign}${change.toFixed(1)} pts` : `${sign}${change.toFixed(1)}%`;
}

export const monthLabel = (month: string, style: "short" | "long" = "short") =>
  new Date(`${month}-01T12:00:00`).toLocaleDateString("en-GB", style === "short" ? { month: "short" } : { month: "long", year: "numeric" });

/* Module metrics (live LOGIC ONE records) ------------------------------------------------- */

export interface ModuleFigures {
  learningCompletion: number | null;
  complianceCompletion: number | null;
  learningAssigned: number;
  policiesRequired: number;
}

/* Rule-based insights ------------------------------------------------------------------ */

const R = (n: number) => formatValue("revenue", n);

/**
 * Transparent rules over the shared data. Each finding states its rule, its evidence and
 * that contributing factors are possibilities, not confirmed causes.
 */
export function ruleInsights(months: BusinessMonth[], modules: ModuleFigures, at = months.length - 1): IntelInsight[] {
  const cur = months[at];
  const prev = months[at - 1];
  if (!cur || !prev) return [];
  const out: IntelInsight[] = [];
  const period = cur.month;
  const base = { origin: "rule" as const, period, reviewStatus: "unreviewed" as const, createdAt: `${period}-28T09:00:00.000Z`, updatedAt: `${period}-28T09:00:00.000Z`, authorUserId: null };
  const add = (i: Omit<IntelInsight, keyof typeof base | "id">, id: string) => out.push({ ...base, ...i, id: `rule-${id}-${period}` });

  const profit = value(cur, "operatingProfit");
  const profitPrev = value(prev, "operatingProfit");
  const profitChange = pctChange(profit, profitPrev);
  if (profitChange !== null && Math.abs(profitChange) >= 5) {
    const up = profitChange > 0;
    add({ title: up ? "Improved operating profitability" : "Operating profit fell", kind: up ? "positive" : "risk", domain: "finance", metric: "operatingProfit", sensitivity: "finance", impactLevel: Math.abs(profitChange) >= 10 ? "high" : "medium", datasetId: "ds-finance",
      whatHappened: `Operating profit ${up ? "rose" : "fell"} ${Math.abs(profitChange).toFixed(1)}% to ${R(profit)} compared with ${monthLabel(prev.month, "long")}.`,
      why: `Possible contributors (not confirmed): revenue changed ${formatChange("revenue", pctChange(cur.revenue, prev.revenue))} while operating expenditure changed ${formatChange("opex", pctChange(cur.opex, prev.opex))}.`,
      impact: `Operating margin is ${value(cur, "operatingMargin").toFixed(1)}% (${formatChange("operatingMargin", Math.round((value(cur, "operatingMargin") - value(prev, "operatingMargin")) * 10) / 10)}).`,
      evidence: [{ label: "Revenue", value: `${R(prev.revenue)} → ${R(cur.revenue)}` }, { label: "Operating expenditure", value: `${R(prev.opex)} → ${R(cur.opex)}` }, { label: "Rule", value: "Operating profit moved by 5% or more month on month" }],
      action: up ? "Confirm which contracts drove the revenue increase before planning on it continuing." : "Review the largest cost movements with Finance this week." }, "profit");
  }

  const variance = pctChange(cur.procurementSpend, cur.procurementBudget);
  if (variance !== null && variance > 5) {
    add({ title: "Procurement spend requires attention", kind: "attention", domain: "procurement", metric: "procurementSpend", sensitivity: "finance", impactLevel: variance > 10 ? "high" : "medium", datasetId: "ds-procurement",
      whatHappened: `Purchasing spend of ${R(cur.procurementSpend)} was ${variance.toFixed(1)}% over the monthly budget of ${R(cur.procurementBudget)}.`,
      why: "Possible contributors (not confirmed): unplanned equipment purchases or price increases. The data shows the overspend, not its cause.",
      impact: `${R(cur.procurementSpend - cur.procurementBudget)} over budget this month.`,
      evidence: [{ label: "Spend", value: R(cur.procurementSpend) }, { label: "Budget", value: R(cur.procurementBudget) }, { label: "Rule", value: "Spend more than 5% above budget" }],
      action: "Review supplier pricing and approval controls for this month's largest purchase orders." }, "procurement");
  } else if (variance !== null && variance < -3) {
    add({ title: "Procurement spend under budget", kind: "positive", domain: "procurement", metric: "procurementSpend", sensitivity: "finance", impactLevel: "low", datasetId: "ds-procurement",
      whatHappened: `Spend was ${Math.abs(variance).toFixed(1)}% under budget.`, why: "Possible contributors (not confirmed): deferred purchases or better pricing.", impact: `${R(cur.procurementBudget - cur.procurementSpend)} under budget.`,
      evidence: [{ label: "Spend", value: R(cur.procurementSpend) }, { label: "Budget", value: R(cur.procurementBudget) }], action: "Check whether any purchases were deferred into next month." }, "procurement");
  }

  const hcChange = pctChange(cur.headcount, prev.headcount);
  if (hcChange !== null && hcChange !== 0) {
    add({ title: cur.leavers > cur.hires ? "More leavers than hires" : "Workforce growing", kind: cur.leavers > cur.hires ? "attention" : "positive", domain: "people", metric: "headcount", sensitivity: "workforce", impactLevel: "medium", datasetId: "ds-headcount",
      whatHappened: `Headcount moved from ${prev.headcount} to ${cur.headcount} (${formatChange("headcount", hcChange)}): ${cur.hires} joined and ${cur.leavers} left.`,
      why: "This is a count only. Reasons for leaving are not in this dataset.",
      impact: cur.leavers > cur.hires ? "Capacity is shrinking while utilisation is high." : "Additional capacity is coming online.",
      evidence: [{ label: "Hires", value: String(cur.hires) }, { label: "Leavers", value: String(cur.leavers) }], action: cur.leavers > cur.hires ? "Ask HR to review exit interviews for the month." : "Make sure onboarding learning is assigned to new starters." }, "headcount");
  }

  if (cur.utilisation >= 85) {
    add({ title: "Potential resource constraint", kind: "risk", domain: "operations", metric: "utilisation", sensitivity: "general", impactLevel: cur.utilisation >= 90 ? "high" : "medium", datasetId: "ds-operations",
      whatHappened: `Resource utilisation reached ${cur.utilisation.toFixed(1)}%.`, why: "Utilisation above 85% leaves little room for unplanned work.", impact: "Upcoming projects may slip if more work is added.",
      evidence: [{ label: "Utilisation", value: `${prev.utilisation.toFixed(1)}% → ${cur.utilisation.toFixed(1)}%` }, { label: "Rule", value: "Utilisation at or above 85%" }], action: "Review next quarter's project plan against available capacity." }, "utilisation");
  } else if (cur.utilisation < 70) {
    add({ title: "Spare delivery capacity", kind: "opportunity", domain: "operations", metric: "utilisation", sensitivity: "general", impactLevel: "medium", datasetId: "ds-operations",
      whatHappened: `Utilisation was ${cur.utilisation.toFixed(1)}%.`, why: "Below 70% suggests available capacity.", impact: "Capacity could take on additional client work.",
      evidence: [{ label: "Utilisation", value: `${cur.utilisation.toFixed(1)}%` }], action: "Share available capacity with the commercial team." }, "utilisation");
  }

  if (cur.onTimeDelivery < 92) {
    add({ title: "On-time delivery below target", kind: cur.onTimeDelivery < 88 ? "risk" : "attention", domain: "logistics", metric: "onTimeDelivery", sensitivity: "general", impactLevel: "medium", datasetId: "ds-logistics",
      whatHappened: `${cur.onTimeDelivery.toFixed(1)}% of deliveries arrived on time against a 92% target.`, why: "Possible contributors (not confirmed): fleet availability and route changes.", impact: `${Math.round((cur.shipments * (100 - cur.onTimeDelivery)) / 100)} late deliveries this month.`,
      evidence: [{ label: "On-time", value: `${cur.onTimeDelivery.toFixed(1)}%` }, { label: "Fleet utilisation", value: `${cur.fleetUtilisation.toFixed(1)}%` }], action: "Review the late deliveries by route with the logistics lead." }, "otd");
  }

  const pipe = pctChange(cur.pipeline, prev.pipeline);
  if (pipe !== null && pipe >= 5) {
    add({ title: "Growing sales pipeline", kind: "opportunity", domain: "commercial", metric: "pipeline", sensitivity: "finance", impactLevel: pipe >= 10 ? "high" : "medium", datasetId: "ds-commercial",
      whatHappened: `The weighted pipeline grew ${pipe.toFixed(1)}% to ${R(cur.pipeline)}.`, why: "Possible contributors (not confirmed): new opportunities from existing clients.", impact: "More revenue could convert in the coming quarter.",
      evidence: [{ label: "Pipeline", value: `${R(prev.pipeline)} → ${R(cur.pipeline)}` }, { label: "New clients", value: String(cur.newClients) }], action: "Prioritise the largest opportunities and plan delivery capacity for them." }, "pipeline");
  }

  if (modules.learningCompletion !== null && modules.learningCompletion < 80) {
    add({ title: "Learning completion below 80%", kind: "attention", domain: "people", metric: "learningCompletion", sensitivity: "general", impactLevel: "low", datasetId: "ds-learning",
      whatHappened: `${modules.learningCompletion.toFixed(1)}% of ${modules.learningAssigned} assigned courses are complete.`, why: "Read from LOGIC ONE Learning records.", impact: "Employees may be missing required knowledge.",
      evidence: [{ label: "Completion", value: `${modules.learningCompletion.toFixed(1)}%` }], action: "Remind managers to follow up on overdue courses." }, "learning");
  }
  if (modules.complianceCompletion !== null && modules.complianceCompletion < 90) {
    add({ title: "Outstanding policy acknowledgements", kind: "attention", domain: "people", metric: "complianceCompletion", sensitivity: "general", impactLevel: "medium", datasetId: "ds-compliance",
      whatHappened: `${modules.complianceCompletion.toFixed(1)}% of ${modules.policiesRequired} required policy acknowledgements are complete.`, why: "Read from LOGIC ONE Compliance records.", impact: "Unacknowledged policies are a compliance exposure.",
      evidence: [{ label: "Completion", value: `${modules.complianceCompletion.toFixed(1)}%` }], action: "Send a reminder for outstanding acknowledgements." }, "compliance");
  }
  return out;
}

/* Data quality ------------------------------------------------------------------------- */

/** Measured from the rows themselves: completeness, type validity and freshness. */
export function qualityOf(ds: IntelDataset, now: Date): QualityRun {
  const cells = ds.rows.length * ds.columns.length;
  let filled = 0;
  let valid = 0;
  const issues: string[] = [];
  ds.columns.forEach((col, c) => {
    let missing = 0;
    let wrong = 0;
    for (const row of ds.rows) {
      const v = row[c];
      if (v === null || v === undefined || v === "") {
        missing++;
        continue;
      }
      filled++;
      const ok = col.type === "number" ? typeof v === "number" || (!Number.isNaN(Number(v)) && String(v).trim() !== "") : col.type === "date" ? !Number.isNaN(new Date(String(v)).getTime()) : true;
      if (ok) valid++;
      else wrong++;
    }
    if (missing) issues.push(`${missing} empty ${missing === 1 ? "value" : "values"} in “${col.name}”`);
    if (wrong) issues.push(`${wrong} ${wrong === 1 ? "value doesn't" : "values don't"} match the ${col.type} type in “${col.name}”`);
  });
  const ageDays = (now.getTime() - new Date(ds.lastRefreshedAt).getTime()) / 86_400_000;
  const fresh = ageDays <= ds.refreshDays;
  if (!fresh) issues.push(`Not refreshed for ${Math.floor(ageDays)} days (expected every ${ds.refreshDays})`);
  return { at: now.toISOString(), completeness: cells ? filled / cells : 1, validity: filled ? valid / filled : 1, fresh, issues };
}

export type QualityStatus = "trusted" | "in-review" | "issues";
export const QUALITY_LABEL: Record<QualityStatus, string> = { trusted: "Trusted", "in-review": "In review", issues: "Issues" };

/** Trusted only when every check passes; small gaps are "in review"; anything worse has issues. */
export function qualityStatus(q: QualityRun): QualityStatus {
  if (q.completeness === 1 && q.validity === 1 && q.fresh) return "trusted";
  if (q.completeness >= 0.97 && q.validity >= 0.97) return "in-review";
  return "issues";
}

/* Scheduling ----------------------------------------------------------------------------- */

const addPeriod = (d: Date, f: Frequency) => {
  const n = new Date(d);
  if (f === "daily") n.setDate(n.getDate() + 1);
  if (f === "weekly") n.setDate(n.getDate() + 7);
  if (f === "monthly") n.setMonth(n.getMonth() + 1);
  if (f === "quarterly") n.setMonth(n.getMonth() + 3);
  return n;
};

/** Next run at or after `now`, stepping from the start date by the frequency. */
export function nextRun(s: Pick<IntelSchedule, "startDate" | "time" | "frequency" | "status">, now: Date): Date | null {
  if (s.status !== "active") return null;
  const [h, m] = s.time.split(":").map(Number);
  let d = new Date(s.startDate);
  d.setHours(h ?? 8, m ?? 0, 0, 0);
  for (let i = 0; d < now && i < 5000; i++) d = addPeriod(d, s.frequency);
  return d;
}

export function lastRun(s: IntelSchedule) {
  return [...s.runs].sort((a, b) => b.at.localeCompare(a.at))[0] ?? null;
}
