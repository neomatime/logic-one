/**
 * Intelligence Hub types. The Hub is a reading and analysis layer: systems of record
 * (finance, HR, LOGIC ONE modules) stay authoritative; the Hub stores catalogue
 * metadata, simulated source data for the prototype, and the user's own pins and history.
 */
import type { Entity, ID, ISODate } from "./domain";

/** Business functions the Hub is organised by. Labels and order come from configuration. */
export type IntelDomain = "finance" | "people" | "procurement" | "commercial" | "operations" | "logistics";

/**
 * Who may see a record. `general` is open to every signed-in employee;
 * `finance` needs `intelligence.finance`; `workforce` needs `intelligence.workforce`.
 */
export type Sensitivity = "general" | "finance" | "workforce";

export type MetricKey =
  | "revenue"
  | "opex"
  | "operatingProfit"
  | "operatingMargin"
  | "headcount"
  | "hires"
  | "leavers"
  | "procurementSpend"
  | "procurementBudget"
  | "pipeline"
  | "newClients"
  | "utilisation"
  | "onTimeDelivery"
  | "shipments"
  | "fleetUtilisation"
  | "learningCompletion"
  | "complianceCompletion";

export type MetricUnit = "zar" | "count" | "pct";

/** One month of simulated business figures (systems of record are simulated in the prototype). */
export interface BusinessMonth extends Entity {
  month: string; // YYYY-MM
  revenue: number;
  opex: number;
  headcount: number;
  hires: number;
  leavers: number;
  procurementSpend: number;
  procurementBudget: number;
  pipeline: number;
  newClients: number;
  utilisation: number;
  onTimeDelivery: number;
  shipments: number;
  fleetUtilisation: number;
}

export interface MetricDefinition {
  key: MetricKey;
  label: string;
  unit: MetricUnit;
  domain: IntelDomain;
  sensitivity: Sensitivity;
  /** Higher is better (false for costs and leavers). */
  higherIsBetter: boolean;
  description: string;
  /** Where the number comes from. */
  source: string;
}

export interface DomainConfig {
  id: IntelDomain;
  label: string;
  description: string;
  visible: boolean;
}

export interface HubConfig extends Entity {
  orgId: ID;
  domains: DomainConfig[];
  automation: { autoGenerate: boolean; emailDistribution: boolean; failureNotifications: boolean };
  templates: { id: ID; name: string; description: string; format: "pdf" | "xlsx" | "csv"; isDefault: boolean }[];
}

export type ChartKind = "line" | "bar" | "area";

export interface DashboardWidget {
  id: ID;
  title: string;
  metrics: MetricKey[];
  chart: ChartKind | "kpi" | "table";
}

export type CatalogueStatus = "live" | "draft" | "archived";

export interface IntelDashboard extends Entity {
  title: string;
  description: string;
  domain: IntelDomain | "executive";
  sensitivity: Sensitivity;
  /** Headline metric for the catalogue card. */
  headline: MetricKey;
  widgets: DashboardWidget[];
  sourceIds: ID[];
  datasetIds: ID[];
  /** An embedded third-party report (e.g. Power BI), shown in place of native widgets when set. */
  embedUrl?: string | null;
  status: CatalogueStatus;
  ownerUserId: ID;
}

export type ReportType = "financial" | "executive" | "workforce" | "procurement" | "commercial" | "operational" | "logistics" | "compliance";

export interface ReportVersion {
  id: ID;
  version: number;
  publishedAt: ISODate;
  publishedBy: ID;
  note: string;
  /** Reference to an existing LOGIC ONE document (never a copy). */
  documentId?: ID | null;
  /** An uploaded file stored with the report when no document exists. */
  blobId?: ID | null;
  fileName?: string | null;
}

export interface IntelReport extends Entity {
  title: string;
  description: string;
  domain: IntelDomain | "executive";
  type: ReportType;
  sensitivity: Sensitivity;
  /** Reporting period, e.g. "2026-11" (monthly) or "2026-Q3". */
  period: string;
  ownerUserId: ID;
  status: "published" | "draft" | "archived";
  featured: boolean;
  headline?: MetricKey | null;
  /** Metrics shown in the generated preview. */
  metrics: MetricKey[];
  versions: ReportVersion[];
  datasetIds: ID[];
  dashboardIds: ID[];
  /** Employees the report was shared with (each validated against the report's sensitivity). */
  sharedWith: ID[];
}

export type DataType = "Aggregated" | "Transactional" | "Performance" | "Reference";
export type Classification = "Public" | "Internal" | "Confidential" | "Restricted";

export interface DatasetColumn {
  name: string;
  type: "text" | "number" | "date";
}

export interface QualityRun {
  at: ISODate;
  completeness: number; // share of non-empty cells, 0–1
  validity: number; // share of cells matching their column type, 0–1
  fresh: boolean;
  issues: string[];
}

export interface IntelDataset extends Entity {
  name: string;
  description: string;
  domain: IntelDomain;
  dataType: DataType;
  classification: Classification;
  sensitivity: Sensitivity;
  sourceId: ID;
  ownerUserId: ID;
  columns: DatasetColumn[];
  rows: (string | number | null)[][];
  /** Expected refresh interval in days; used by the freshness check. */
  refreshDays: number;
  lastRefreshedAt: ISODate;
  refreshes: { at: ISODate; records: number; ok: boolean; note: string }[];
  imports: { at: ISODate; by: ID; fileName: string; records: number }[];
  status: "active" | "archived";
}

export type SourceStatus = "connected" | "pending" | "error" | "paused" | "disconnected";
export type SourceType = "ERP / finance" | "HR system" | "CRM" | "Procurement" | "Project tool" | "Telematics" | "LOGIC ONE module" | "File import" | "Database" | "API" | "Reporting tool";

export interface IntelSource extends Entity {
  name: string;
  type: SourceType;
  category: IntelDomain | "platform";
  status: SourceStatus;
  /** `simulated` sources stand in for systems not connected in the prototype; `module` reads LOGIC ONE's own records. */
  mode: "simulated" | "module" | "manual";
  ownerUserId: ID;
  refreshFrequency: "hourly" | "daily" | "weekly" | "monthly" | "manual";
  lastRefreshAt?: ISODate | null;
  description: string;
  history: { at: ISODate; event: "refresh" | "connected" | "test" | "paused" | "resumed" | "error" | "resolved" | "disconnected" | "created"; ok: boolean; message: string }[];
}

export type InsightKind = "positive" | "attention" | "opportunity" | "risk";
export type InsightOrigin = "rule" | "analyst" | "ai-suggestion";

export interface IntelInsight extends Entity {
  title: string;
  kind: InsightKind;
  origin: InsightOrigin;
  domain: IntelDomain;
  metric: MetricKey;
  period: string; // YYYY-MM
  sensitivity: Sensitivity;
  whatHappened: string;
  why: string;
  impact: string;
  evidence: { label: string; value: string }[];
  action: string;
  impactLevel: "high" | "medium" | "low";
  datasetId?: ID | null;
  authorUserId?: ID | null;
  reviewStatus: "unreviewed" | "reviewed" | "actioned";
}

export type Frequency = "daily" | "weekly" | "monthly" | "quarterly";

export interface ScheduleRun {
  id: ID;
  at: ISODate;
  status: "success" | "failed";
  delivered: number;
  skipped: number;
  message: string;
  manual: boolean;
}

export interface IntelSchedule extends Entity {
  name: string;
  reportId: ID;
  frequency: Frequency;
  startDate: ISODate;
  time: string; // HH:mm
  timeZone: string;
  /** Which period each edition covers. */
  periodRule: "previous-period" | "period-to-date";
  recipients: ID[];
  delivery: "email" | "in-app";
  format: "pdf" | "xlsx" | "csv";
  notifyOnFailure: boolean;
  status: "active" | "paused" | "archived";
  ownerUserId: ID;
  runs: ScheduleRun[];
}

/** Per-employee pins and history (never shared with others). */
export interface IntelUserState extends Entity {
  userId: ID;
  pinnedDashboardIds: ID[];
  recent: { kind: "dashboard" | "report"; id: ID; at: ISODate }[];
}

export interface IntelActivity extends Entity {
  kind: "dataset-added" | "dataset-updated" | "quality-check" | "metadata" | "source-refresh" | "source-connected" | "source-change" | "source-error" | "source-resolved";
  title: string;
  subject: string;
  ok: boolean;
}
