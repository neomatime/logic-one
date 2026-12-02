/**
 * Intelligence Hub repository contract.
 *
 * Access is enforced here, not by hiding UI: every list is filtered by the record's
 * sensitivity (`general`, `finance`, `workforce`) against the viewer's permissions, and
 * every change checks `intelligence.publish` or `intelligence.data`. Systems of record stay
 * authoritative; the Hub reads them (live for LOGIC ONE modules, simulated for the rest).
 */
import type { ID } from "@/types/domain";
import type { BusinessMonth, HubConfig, IntelActivity, IntelDashboard, IntelDataset, IntelInsight, IntelReport, IntelSchedule, IntelSource, IntelUserState, MetricKey } from "@/types/intelligence";

export interface IntelCapability {
  finance: boolean;
  workforce: boolean;
  publish: boolean;
  data: boolean;
}

export interface BusinessData {
  months: BusinessMonth[];
  /** Metrics the viewer may see. Others are blanked (NaN) in `months`. */
  visibleMetrics: MetricKey[];
  learningCompletion: number | null;
  complianceCompletion: number | null;
  learningAssigned: number;
  policiesRequired: number;
}

export interface PublishReportInput {
  title: string;
  description: string;
  domain: IntelReport["domain"];
  type: IntelReport["type"];
  sensitivity: IntelReport["sensitivity"];
  period: string;
  metrics: MetricKey[];
  /** Reference an existing LOGIC ONE document… */
  documentId?: ID | null;
  /** …or upload a file. */
  file?: File | null;
  note?: string;
}

export interface ImportDatasetInput {
  name: string;
  description: string;
  domain: IntelDataset["domain"];
  dataType: IntelDataset["dataType"];
  classification: IntelDataset["classification"];
  sensitivity: IntelDataset["sensitivity"];
  columns: IntelDataset["columns"];
  rows: IntelDataset["rows"];
  fileName: string;
}

export type ScheduleInput = Omit<IntelSchedule, "id" | "createdAt" | "updatedAt" | "runs" | "ownerUserId"> & { id?: ID };

export interface IntelligenceRepository {
  getCapability(): Promise<IntelCapability>;
  getConfig(): Promise<HubConfig>;
  updateConfig(patch: Partial<Pick<HubConfig, "domains" | "automation" | "templates">>): Promise<HubConfig>;
  getBusinessData(): Promise<BusinessData>;

  listDashboards(): Promise<IntelDashboard[]>;
  updateDashboard(id: ID, patch: Partial<Pick<IntelDashboard, "embedUrl" | "status" | "description">>): Promise<IntelDashboard>;
  getUserState(): Promise<IntelUserState>;
  setPinned(dashboardId: ID, pinned: boolean): Promise<IntelUserState>;
  recordView(kind: "dashboard" | "report", id: ID): Promise<void>;

  listReports(): Promise<IntelReport[]>;
  publishReport(input: PublishReportInput, reportId?: ID): Promise<IntelReport>;
  shareReport(id: ID, userIds: ID[]): Promise<{ report: IntelReport; refused: ID[] }>;
  setReportStatus(id: ID, status: IntelReport["status"]): Promise<IntelReport>;
  getReportFile(reportId: ID, versionId: ID): Promise<{ blob: Blob; fileName: string } | null>;

  listDatasets(): Promise<IntelDataset[]>;
  importDataset(input: ImportDatasetInput): Promise<IntelDataset>;
  updateDataset(id: ID, patch: Partial<Pick<IntelDataset, "name" | "description" | "classification" | "status">>): Promise<IntelDataset>;
  refreshDataset(id: ID): Promise<IntelDataset>;

  listSources(): Promise<IntelSource[]>;
  createSource(input: Pick<IntelSource, "name" | "type" | "category" | "refreshFrequency" | "description">): Promise<IntelSource>;
  sourceAction(id: ID, action: "test" | "refresh" | "pause" | "resume" | "disconnect"): Promise<IntelSource>;

  listInsights(): Promise<IntelInsight[]>;
  saveInsight(input: Omit<IntelInsight, "id" | "createdAt" | "updatedAt" | "origin" | "authorUserId" | "reviewStatus"> & { id?: ID }): Promise<IntelInsight>;
  /** Runs the transparent rules for one metric on the latest month and keeps any findings. */
  generateInsights(metric: MetricKey): Promise<IntelInsight[]>;
  setInsightReview(id: ID, status: IntelInsight["reviewStatus"]): Promise<IntelInsight>;

  listSchedules(): Promise<IntelSchedule[]>;
  saveSchedule(input: ScheduleInput): Promise<IntelSchedule>;
  setScheduleStatus(id: ID, status: IntelSchedule["status"]): Promise<IntelSchedule>;
  /** Simulated: generates the edition and "delivers" it in-app only. No email is ever sent. */
  runSchedule(id: ID): Promise<IntelSchedule>;
  deleteSchedule(id: ID): Promise<void>;

  listActivity(): Promise<IntelActivity[]>;
}
