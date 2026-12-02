/**
 * LOGIC ONE domain model.
 *
 * These interfaces are the contract between the UI and the data layer. The mock
 * adapters implement them today; future API adapters must return the same shapes.
 * All dates are ISO-8601 strings.
 */

export type ID = string;
export type ISODate = string;

export interface Entity {
  id: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Organisation, people and access                                     */
/* ------------------------------------------------------------------ */

export type RoleKey =
  | "employee"
  | "manager"
  | "hr"
  | "compliance-officer"
  | "content-admin"
  | "system-admin";

export type Permission =
  | "documents.manage"
  | "documents.purge"
  | "learning.author"
  | "learning.assign"
  | "compliance.manage"
  | "compliance.assign"
  | "performance.manage-team"
  | "performance.review"
  | "people.manage"
  | "settings.manage"
  | "audit.view"
  | "kpi.manage-team"
  | "kpi.oversee"
  | "kpi.configure"
  | "explore.content"
  | "explore.careers"
  | "explore.shop"
  | "explore.awards"
  | "explore.configure"
  | "intelligence.access"
  | "intelligence.finance"
  | "intelligence.workforce"
  | "intelligence.publish"
  | "intelligence.data";

export interface Role extends Entity {
  key: RoleKey;
  name: string;
  description: string;
  permissions: Permission[];
}

export interface Department extends Entity {
  name: string;
  headUserId?: ID;
}

export interface User extends Entity {
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  departmentId: ID;
  roleKey: RoleKey;
  managerId?: ID;
  employmentStartDate: ISODate;
  status: "active" | "invited" | "deactivated";
}

export type ThemePreference = "light" | "dark" | "system";

export interface Organisation extends Entity {
  name: string;
  timeZone: string;
  dateFormat: "dd MMM yyyy" | "yyyy-MM-dd" | "dd/MM/yyyy";
  weekStart: "monday" | "sunday";
  defaultLanguage: "en-ZA" | "en-GB" | "en-US";
  brandPrimary: string;
  brandAccent: string;
  theme: ThemePreference;
  performanceCycle: "annual" | "biannual" | "quarterly";
  goalFramework: "OKRs" | "KPIs";
  complianceCadence: "monthly" | "quarterly" | "annual";
  declarationCadence: "employment-anniversary" | "calendar-year";
  reminderLeadDays: number;
  assessmentPassMark: number;
  assessmentMaxAttempts: number;
  externalLearningBudget: number;
  sessionTimeoutMinutes: number;
  kpiCycle: "annual" | "biannual";
  kpiReviewFrequency: "quarterly" | "biannual";
  /** Workload indicator thresholds (utilisation %). Not performance ratings. */
  capacityHealthyMax: number;
  capacityApproachingMax: number;
  requireMfa: boolean;
  /** Document access: employees without document permissions see PDFs only. Defaults to on. */
  documentAccess?: { employeesPdfOnly: boolean };
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export type DocumentCategory = "Policy" | "SOP" | "Template" | "Training" | "Form" | "Register" | "Reference";

export interface Folder extends Entity {
  name: string;
  description?: string;
  parentId: ID | null;
  ownerTeam: string;
  deletedAt?: ISODate | null;
}

export interface DocumentVersion {
  id: ID;
  version: number;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: ISODate;
  uploadedBy: ID;
  blobId?: ID;
  note?: string;
}

/* Office editing --------------------------------------------------------- */

/** Word-processing or spreadsheet document that can be edited in the browser. */
export type OfficeKind = "word" | "excel";

/** Content edited in the demo editor (Microsoft 365 edits the real .docx/.xlsx instead). */
export type OfficeContent = { kind: "word"; html: string } | { kind: "excel"; cells: string[][] };

/** Demo-mode copy of a document's content for one version. */
export interface OfficeDraft extends Entity {
  documentId: ID;
  version: number;
  content: OfficeContent;
  editedBy: ID;
}

/**
 * How a document opens for editing.
 * - `microsoft365`: Word or Excel for the web, embedded from SharePoint (edits save to SharePoint automatically).
 * - `demo`: the built-in demo editor, used until Microsoft 365 is connected.
 */
export type OfficeSession =
  | { mode: "microsoft365"; kind: OfficeKind; editUrl: string; version: number }
  | { mode: "demo"; kind: OfficeKind; content: OfficeContent; version: number; fromVersion: number | null };

export interface DocumentRecord extends Entity {
  name: string;
  folderId: ID | null;
  category: DocumentCategory;
  ownerTeam: string;
  description?: string;
  tags: string[];
  versions: DocumentVersion[];
  favourite: boolean;
  sharedWithMe: boolean;
  lastOpenedAt?: ISODate | null;
  deletedAt?: ISODate | null;
}

/* ------------------------------------------------------------------ */
/* Learning                                                            */
/* ------------------------------------------------------------------ */

export type LearningCollection = "products" | "commercial" | "services" | "foundations";
export type CourseLevel = "Foundation" | "Intermediate" | "Advanced";
export type CourseStatus = "draft" | "published" | "archived";
export type LessonType = "video" | "reading" | "assessment";

export interface Lesson {
  id: ID;
  title: string;
  type: LessonType;
  durationMinutes: number;
  content: string;
  status: "draft" | "published";
  assessmentId?: ID;
}

export interface Module {
  id: ID;
  title: string;
  lessons: Lesson[];
}

export interface Course extends Entity {
  title: string;
  summary: string;
  collection: LearningCollection;
  level: CourseLevel;
  status: CourseStatus;
  coverSeed: number;
  modules: Module[];
  ownerId: ID;
  tags: string[];
  competence: CourseCompetence;
  /** The course's final test (an Assessment with kind "final"), or null when none exists yet. */
  finalTestId: ID | null;
}

/** How long a competence lasts, in months. null means it never expires. */
export type CompetenceValidity = 6 | 12 | 24 | 36 | null;

export interface CourseCompetence {
  /** When false, finishing the course records completion rather than competence. */
  required: boolean;
  passMark: number;
  maxAttempts: number;
  validityMonths: CompetenceValidity;
}

export interface Question {
  id: ID;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface Assessment extends Entity {
  courseId: ID;
  /** "module" quizzes check one module; the "final" test decides competence. */
  kind: "module" | "final";
  /** The module a quiz belongs to; null for the final test. */
  moduleId: ID | null;
  title: string;
  /** For the final test, mirrors course.competence.passMark (kept in sync by the adapter). */
  passMark: number;
  /** For the final test, mirrors course.competence.maxAttempts (kept in sync by the adapter). */
  maxAttempts: number;
  status: "draft" | "published";
  questions: Question[];
}

export interface AssessmentAttempt {
  id: ID;
  assessmentId: ID;
  submittedAt: ISODate;
  score: number;
  passed: boolean;
  answers: number[];
}

export interface LearningAssignment extends Entity {
  courseId: ID;
  userId: ID;
  assignedBy: ID;
  dueDate?: ISODate | null;
  required: boolean;
}

export interface LearningProgress extends Entity {
  courseId: ID;
  userId: ID;
  completedLessonIds: ID[];
  attempts: AssessmentAttempt[];
  startedAt?: ISODate | null;
  completedAt?: ISODate | null;
  lastActivityAt?: ISODate | null;
}

export type CompetenceStatus = "not-started" | "in-progress" | "competent" | "not-yet-competent" | "expired" | "completed";

export interface CompetenceEvent {
  at: ISODate;
  type: "awarded" | "completed" | "expired" | "attempts-granted" | "attempt-failed" | "reminder-sent";
  /** Who caused the event; null for system events. */
  by: ID | null;
  detail: string;
  /** Number of attempts granted, for "attempts-granted" events. */
  amount?: number;
}

export interface CompetenceRecord extends Entity {
  userId: ID;
  courseId: ID;
  status: CompetenceStatus;
  awardedAt: ISODate | null;
  expiresAt: ISODate | null;
  score: number | null;
  attemptsAllowed: number;
  attemptsUsed: number;
  history: CompetenceEvent[];
}

export interface TrainingSession extends Entity {
  title: string;
  courseId?: ID;
  startsAt: ISODate;
  endsAt: ISODate;
  location: string;
  facilitator: string;
  capacity: number;
  registeredUserIds: ID[];
  category: "Learning" | "Compliance" | "Performance";
}

export interface Certification extends Entity {
  userId: ID;
  name: string;
  issuer: string;
  issuedAt: ISODate;
  expiresAt?: ISODate | null;
  credentialId?: string;
  source: "internal" | "external";
  courseId?: ID;
}

/* ------------------------------------------------------------------ */
/* Compliance                                                          */
/* ------------------------------------------------------------------ */

export type ComplianceDomain =
  | "Regulatory"
  | "Internal Governance"
  | "Information Security"
  | "Health, Safety & Environment"
  | "Operational Controls";

export interface PolicyVersion {
  id: ID;
  version: string;
  publishedAt: ISODate;
  summary: string;
  body: string;
}

export interface Policy extends Entity {
  title: string;
  code: string;
  domain: ComplianceDomain;
  ownerTeam: string;
  status: "draft" | "active" | "archived";
  reviewDate: ISODate;
  requiresAcknowledgement: boolean;
  versions: PolicyVersion[];
  documentId?: ID;
}

export interface Acknowledgement extends Entity {
  policyId: ID;
  policyVersionId: ID;
  userId: ID;
  acknowledgedAt: ISODate;
  statement: string;
}

export interface DeclarationStatement {
  id: ID;
  text: string;
  answer: "confirm" | "disclose";
  disclosure?: string;
}

export interface Declaration extends Entity {
  userId: ID;
  kind: "annual-compliance" | "conflict-of-interest";
  cycleLabel: string;
  dueDate: ISODate;
  submittedAt?: ISODate | null;
  statements: DeclarationStatement[];
}

export type ObligationKind = "policy-acknowledgement" | "declaration" | "training" | "task";
export type ObligationStatus = "open" | "in-progress" | "completed" | "withdrawn";

export interface ComplianceObligation extends Entity {
  title: string;
  description: string;
  kind: ObligationKind;
  domain: ComplianceDomain;
  assigneeId: ID;
  assignedBy: ID;
  dueDate: ISODate;
  status: ObligationStatus;
  linkedPolicyId?: ID;
  linkedCourseId?: ID;
  linkedDeclarationId?: ID;
  completedAt?: ISODate | null;
  withdrawnReason?: string;
}

export interface ComplianceAssessment extends Entity {
  title: string;
  domain: ComplianceDomain;
  type: "Internal" | "External" | "Self-assessment";
  scheduledFor: ISODate;
  ownerId: ID;
  status: "scheduled" | "in-progress" | "completed";
  score?: number | null;
  findings: number;
}

export interface Incident extends Entity {
  title: string;
  domain: ComplianceDomain;
  severity: "low" | "medium" | "high";
  status: "open" | "investigating" | "resolved";
  reportedBy: ID;
  reportedAt: ISODate;
  resolvedAt?: ISODate | null;
  description: string;
}

export interface ComplianceEvent extends Entity {
  title: string;
  category: "Assessment" | "Governance" | "Operations" | "Training";
  startsAt: ISODate;
  endsAt: ISODate;
  location: string;
}

/* ------------------------------------------------------------------ */
/* Performance and development                                         */
/* ------------------------------------------------------------------ */

export type FocusArea = "Objectives" | "Delivery & Execution" | "Collaboration" | "Capability Growth" | "Value & Impact";

export interface KPI extends Entity {
  userId: ID;
  title: string;
  focusArea: FocusArea;
  target: number;
  actual: number;
  unit: string;
  period: string;
  status: "draft" | "active" | "archived";
}

export interface ReviewComment {
  id: ID;
  authorId: ID;
  body: string;
  createdAt: ISODate;
}

export interface PerformanceReview extends Entity {
  userId: ID;
  reviewerId: ID;
  period: string;
  status: "draft" | "in-progress" | "submitted" | "finalised";
  rating?: number | null;
  outcome?: string | null;
  scheduledFor: ISODate;
  comments: ReviewComment[];
  finalisedAt?: ISODate | null;
}

export type DevelopmentStage = "define-goals" | "approve-plan" | "in-progress" | "complete-review";

export interface DevelopmentGoal {
  id: ID;
  title: string;
  done: boolean;
}

export interface DevelopmentPlan extends Entity {
  userId: ID;
  title: string;
  period: string;
  stage: DevelopmentStage;
  status: "draft" | "active" | "archived";
  goals: DevelopmentGoal[];
  managerComment?: string;
}

export type ExternalTrainingType = "Academic" | "Certification" | "Short Course";
export type ExternalTrainingStatus = "planned" | "in-progress" | "completed" | "withdrawn";
export type ExternalFocusArea = "Business & Leadership" | "Technology & Digital" | "Operations & Industry" | "Professional Certifications";

export interface Milestone {
  id: ID;
  title: string;
  dueDate: ISODate;
  done: boolean;
}

export interface ExternalTraining extends Entity {
  userId: ID;
  programme: string;
  provider: string;
  type: ExternalTrainingType;
  qualificationLevel?: "Certificate" | "Diploma" | "Honours" | "Master's" | "MBA" | "Professional";
  focusArea: ExternalFocusArea;
  startDate: ISODate;
  targetCompletion: ISODate;
  progress: number;
  status: ExternalTrainingStatus;
  cost: number;
  milestones: Milestone[];
  supportingDocumentIds: ID[];
  completedAt?: ISODate | null;
}

export interface FundingRequest extends Entity {
  userId: ID;
  programme: string;
  provider: string;
  amount: number;
  justification: string;
  status: "draft" | "submitted" | "approved" | "declined" | "withdrawn";
  submittedAt?: ISODate | null;
  decidedAt?: ISODate | null;
}

export interface PerformanceSnapshot extends Entity {
  periodStart: ISODate;
  granularity: "week" | "month";
  overall: number;
  learning: number;
  compliance: number;
  development: number;
}

export interface SavedReport extends Entity {
  name: string;
  kind: ReportKind;
  period: string;
  starred: boolean;
  generatedAt?: ISODate | null;
}

export type ReportKind = "performance" | "learning" | "compliance" | "certification" | "development";

/* ------------------------------------------------------------------ */
/* Notifications and audit                                             */
/* ------------------------------------------------------------------ */

export interface Notification extends Entity {
  userId: ID;
  title: string;
  body: string;
  href?: string;
  category: "learning" | "compliance" | "performance" | "documents" | "system";
  read: boolean;
}

export interface NotificationPreferences extends Entity {
  userId: ID;
  learningUpdates: boolean;
  performanceReminders: boolean;
  complianceAlerts: boolean;
  documentActivity: boolean;
  digestFrequency: "off" | "daily" | "weekly";
}

export interface AuditEvent extends Entity {
  actorId: ID;
  action: string;
  entityType: string;
  entityId: ID;
  summary: string;
}

export interface Integration extends Entity {
  name: string;
  description: string;
  status: "not-connected" | "planned";
  category: "Identity" | "Productivity" | "HR" | "API";
}

/* ------------------------------------------------------------------ */
/* KPI agreements                                                      */
/* ------------------------------------------------------------------ */

export type KpiAgreementStatus =
  | "draft"
  | "pending-employee"
  | "amendment-requested"
  | "pending-manager"
  | "active"
  | "final-assessment"
  | "completed"
  | "withdrawn"
  | "archived";

export interface KpiProgressUpdate {
  id: ID;
  at: ISODate;
  by: ID;
  value: number;
  comment: string;
  evidence?: { blobId?: ID; fileName: string; sizeBytes: number } | null;
}

export interface KpiObjective {
  id: ID;
  title: string;
  description: string;
  focusArea: FocusArea;
  weight: number; // percent, all objectives total 100
  target: number;
  actual: number;
  unit: string;
  criteria: string; // how it will be evaluated
  /** Marks the optional Work Management & Accountability component. */
  component?: "work-accountability" | null;
  progressUpdates: KpiProgressUpdate[];
}

export interface KpiObjectiveRating {
  objectiveId: ID;
  rating: number; // 1-5
  comment: string;
}

/**
 * A demo attestation. Captures identity, intent, timestamp and agreement version.
 * Simulated in the prototype; not a legally verified electronic signature.
 */
export interface KpiAttestation {
  id: ID;
  kind: "agreement" | "final-assessment";
  role: "employee" | "manager" | "hr";
  userId: ID;
  userName: string;
  intent: string;
  agreementVersion: number;
  signedAt: ISODate;
  simulated: true;
}

export interface KpiQuarterlyReview {
  id: ID;
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  reviewerId: ID;
  reviewedAt: ISODate;
  feedback: string;
  ratings: KpiObjectiveRating[];
}

export interface KpiFinalAssessment {
  selfRatings: KpiObjectiveRating[];
  selfComment: string;
  selfSubmittedAt?: ISODate | null;
  managerRatings: KpiObjectiveRating[];
  managerComment: string;
  overallRating?: number | null;
  managerSubmittedAt?: ISODate | null;
  disagreement?: string | null;
  hrResolution?: string | null;
}

export interface KpiAgreementVersion {
  version: number;
  createdAt: ISODate;
  createdBy: ID;
  summary: string;
  objectives: Omit<KpiObjective, "progressUpdates">[];
}

export interface KpiHistoryEntry {
  id: ID;
  at: ISODate;
  actorId: ID;
  action: string;
  note: string;
}

export interface KpiAgreement extends Entity {
  title: string;
  employeeId: ID;
  managerId: ID;
  cycle: string; // e.g. "2026"
  periodStart: ISODate;
  periodEnd: ISODate;
  status: KpiAgreementStatus;
  version: number;
  objectives: KpiObjective[];
  attestations: KpiAttestation[];
  amendmentRequests: { id: ID; requestedBy: ID; reason: string; requestedAt: ISODate; resolvedAt?: ISODate | null }[];
  versions: KpiAgreementVersion[];
  quarterlyReviews: KpiQuarterlyReview[];
  finalAssessment?: KpiFinalAssessment | null;
  history: KpiHistoryEntry[];
  completedAt?: ISODate | null;
  withdrawnReason?: string | null;
}

export interface KpiTemplate extends Entity {
  name: string;
  description: string;
  objectives: Pick<KpiObjective, "title" | "description" | "focusArea" | "weight" | "target" | "unit" | "criteria" | "component">[];
}

/* ------------------------------------------------------------------ */
/* My Work                                                             */
/* ------------------------------------------------------------------ */

export type WorkRecordType = "task" | "entry" | "achievement";
export type TaskStatus = "not-started" | "in-progress" | "blocked" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high";
export type WorkEntryCategory =
  | "completed-work"
  | "progress"
  | "contribution"
  | "deliverable"
  | "meeting"
  | "challenge"
  | "escalation"
  | "improvement"
  | "context";

/** A previous version of a record, kept whenever it is edited. */
export interface WorkRevision {
  id: ID;
  at: ISODate;
  by: ID;
  summary: string;
  snapshot: Record<string, unknown>;
}

/** Append-only correction or explanation, used once a record is locked by a completed review. */
export interface WorkCorrection {
  id: ID;
  at: ISODate;
  by: ID;
  text: string;
}

interface WorkRecordBase extends Entity {
  userId: ID;
  revisions: WorkRevision[];
  corrections: WorkCorrection[];
}

/** `work_items`: planner tasks. One record, shown in Today / Week / Month by date filters. */
export interface WorkItem extends WorkRecordBase {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  plannedDate: ISODate;
  dueDate?: ISODate | null;
  blocker?: string | null;
  /** Personal notes are never shown to managers. */
  personal: boolean;
  carriedFrom?: ISODate | null;
  completedAt?: ISODate | null;
  /** Effort estimate in hours. Missing estimates are reported, never guessed. */
  estimatedHours?: number | null;
  /** Set when a manager allocated this commitment; such tasks may be reprioritised or reassigned transparently. */
  assignedBy?: ID | null;
}

/** `work_entries`: chronological work log. */
export interface WorkEntry extends WorkRecordBase {
  date: ISODate;
  category: WorkEntryCategory;
  title: string;
  description: string;
  taskId?: ID | null;
}

/** `work_achievements`: significant contributions, recorded deliberately by the employee. */
export interface WorkAchievement extends WorkRecordBase {
  date: ISODate;
  title: string;
  description: string;
  impact: string;
  /** My Journey category. Missing on older records: shown as "Other". */
  category?: AchievementCategory;
}

/** `work_kpi_links`: references from a work record to a KPI objective (no copied content). */
export interface WorkKpiLink extends Entity {
  userId: ID;
  recordType: WorkRecordType;
  recordId: ID;
  agreementId: ID;
  objectiveId: ID;
}

/** `evidence_attachments`: files or links attached to work records. */
export interface EvidenceAttachment extends Entity {
  userId: ID;
  recordType: WorkRecordType;
  recordId: ID;
  kind: "file" | "link";
  name: string;
  url?: string | null;
  blobId?: ID | null;
  sizeBytes?: number | null;
}

/** `work_audit_events`: immutable log of changes to work records. */
export interface WorkAuditEvent extends Entity {
  actorId: ID;
  recordType: WorkRecordType | "link" | "attachment" | "review";
  recordId: ID;
  action: string;
  summary: string;
}

/** A reference from a generated review back to an original record. */
export interface EvidenceRef {
  recordType: WorkRecordType | "progress";
  recordId: ID;
  title: string;
  date: ISODate;
  /** Who stands behind the statement. */
  source: "employee" | "manager" | "system";
  category?: string;
}

/**
 * `performance_snapshots` (annual review drafts). Generated deterministically from
 * linked work records. Once submitted, the content is an immutable snapshot.
 */
export interface AnnualReview extends Entity {
  agreementId: ID;
  employeeId: ID;
  managerId: ID;
  periodStart: ISODate;
  periodEnd: ISODate;
  status: "draft" | "submitted";
  generatedAt: ISODate;
  submittedAt?: ISODate | null;
  objectives: { objectiveId: ID; title: string; weight: number; target: number; actual: number; unit: string; criteria: string; records: EvidenceRef[] }[];
  achievements: EvidenceRef[];
  deliverables: EvidenceRef[];
  challenges: EvidenceRef[];
  attachments: { name: string; recordId: ID; kind: "file" | "link"; url?: string | null }[];
  employeeComments: string;
  omittedEvidence: string;
}

/* ------------------------------------------------------------------ */
/* Team capacity                                                       */
/* ------------------------------------------------------------------ */

/** Scheduled working capacity for an employee (hours per week). Missing profile => Capacity Unknown. */
export interface CapacityProfile extends Entity {
  userId: ID;
  weeklyHours: number;
  /** Recurring known commitments (e.g. study leave, internal duties), hours per week. */
  reservedWeeklyHours: number;
  note?: string | null;
}

/** Approved leave and other unavailable periods (`availability`). */
export interface AvailabilityPeriod extends Entity {
  userId: ID;
  type: "leave" | "public-holiday" | "training" | "other";
  start: ISODate;
  end: ISODate;
  hoursPerDay: number;
  approved: boolean;
  note?: string | null;
}

/** Manager actions taken to support delivery or address workload (`support_actions`). */
export interface SupportAction extends Entity {
  managerId: ID;
  employeeId: ID;
  type: "clarification-request" | "reprioritised" | "reassigned" | "workload-adjusted" | "blocker-reviewed" | "support";
  taskId?: ID | null;
  note: string;
  status: "open" | "resolved";
}

/* ------------------------------------------------------------------ */
/* My Journey                                                          */
/* ------------------------------------------------------------------ */

/** Achievement categories used by My Journey. */
export type AchievementCategory = "performance" | "projects" | "people" | "learning" | "other";

/** What an employee chooses to share with their manager. Everything is private by default. */
export interface JourneySharing {
  vision: boolean;
  roadmap: boolean;
  portfolio: boolean;
  achievements: boolean;
}

/** `journey_profiles`: an employee's own career vision and roadmap summary. Owner-only unless shared. */
export interface JourneyProfile extends Entity {
  userId: ID;
  vision: string;
  visionUpdatedAt?: ISODate | null;
  roadmapSummary: string;
  /** An aspiration, never a promise of promotion. */
  nextRole: { title: string; department?: string | null; targetDate?: ISODate | null } | null;
  /** A colleague the employee names as their mentor. */
  mentorUserId?: ID | null;
  sharing: JourneySharing;
}

export type JourneyItemType = "milestone" | "focus" | "personal";
export type JourneyItemStatus = "planned" | "in-progress" | "completed";

/**
 * `journey_items`: development records the employee owns.
 * - milestone: a step on the career roadmap
 * - focus: a current development priority (not an operational task)
 * - personal: a professional milestone recorded on the timeline
 */
export interface JourneyItem extends Entity {
  userId: ID;
  type: JourneyItemType;
  title: string;
  description?: string | null;
  targetDate: ISODate;
  status: JourneyItemStatus;
  completedAt?: ISODate | null;
}

/** Defined competency scale so levels are never arbitrary percentages. */
export type SkillLevel = 1 | 2 | 3 | 4 | 5;
/** How a level was established. */
export type SkillBasis = "self-assessed" | "manager-confirmed" | "certified";

/** `development_areas`: skills on the roadmap; also shown as Skills & Expertise in the portfolio. */
export interface DevelopmentArea extends Entity {
  userId: ID;
  skill: string;
  currentLevel: SkillLevel;
  targetLevel: SkillLevel;
  basis: SkillBasis;
  evidence?: string | null;
}

export interface EvidenceFile {
  id: ID;
  name: string;
  sizeBytes: number;
  mimeType: string;
  blobId: ID;
}

/** `portfolio_entries`: projects and contributions the employee showcases. */
export interface PortfolioEntry extends Entity {
  userId: ID;
  kind: "project" | "contribution";
  title: string;
  description: string;
  /** The employee's role on a project. */
  role?: string | null;
  category: string;
  date: ISODate;
  /** Measurable outcome, where there is one. */
  outcome?: string | null;
  link?: string | null;
  evidence: EvidenceFile[];
  /** `hive` marks a reference to a project in HiVE (simulated until the integration is connected). */
  source: "self" | "hive";
  archived: boolean;
}

/** `employment_records`: formal role history maintained by HR. Read-only for employees. */
export interface EmploymentRecord extends Entity {
  userId: ID;
  title: string;
  department: string;
  /** Set for roles held before joining. */
  organisation?: string | null;
  startDate: ISODate;
  endDate?: ISODate | null;
  kind: "joined" | "promotion" | "transfer" | "previous";
  description?: string | null;
}
