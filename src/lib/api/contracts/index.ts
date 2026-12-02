/**
 * Repository contracts.
 *
 * The UI talks only to these interfaces (through `@/lib/repositories`). Today they
 * are implemented by IndexedDB-backed mock adapters; a future HTTP adapter must
 * implement the same interfaces so feature code does not change.
 *
 * The acting user is implicit: the mock uses the demo session, a real backend
 * derives it from the access token.
 */
import type { JourneyRepository } from "./journey";
import type { IntelligenceRepository } from "./intelligence";
import type {
  Acknowledgement,
  Assessment,
  AssessmentAttempt,
  AuditEvent,
  Certification,
  ComplianceAssessment,
  ComplianceEvent,
  ComplianceObligation,
  CompetenceRecord,
  Course,
  CourseCompetence,
  Declaration,
  DeclarationStatement,
  Department,
  DevelopmentPlan,
  DocumentCategory,
  DocumentRecord,
  ExternalTraining,
  Folder,
  FundingRequest,
  ID,
  Incident,
  Integration,
  KpiAgreement,
  KpiObjective,
  KpiObjectiveRating,
  KpiTemplate,
  AnnualReview,
  EvidenceAttachment,
  WorkAchievement,
  WorkAuditEvent,
  WorkEntry,
  WorkItem,
  WorkKpiLink,
  WorkRecordType,
  AvailabilityPeriod,
  CapacityProfile,
  SupportAction,
  LearningAssignment,
  LearningProgress,
  Lesson,

  Notification,
  NotificationPreferences,
  Organisation,
  PerformanceReview,
  PerformanceSnapshot,
  Permission,
  Policy,
  Question,
  Role,
  SavedReport,
  TrainingSession,
  User,
} from "@/types/domain";

import type { AwardsRepository } from "./awards";
import type { OfficeRepository } from "./office";
import type { ExploreRepository } from "./explore";

type Input<T> = Omit<T, "id" | "createdAt" | "updatedAt">;

/* Documents ------------------------------------------------------------ */

export interface UploadDocumentInput {
  file: File;
  folderId: ID | null;
  category: DocumentCategory;
  ownerTeam: string;
  description?: string;
}

export interface DocumentsRepository {
  listFolders(): Promise<Folder[]>;
  listDocuments(): Promise<DocumentRecord[]>;
  createFolder(input: { name: string; parentId: ID | null; description?: string; ownerTeam: string }): Promise<Folder>;
  updateFolder(id: ID, patch: Partial<Pick<Folder, "name" | "description" | "parentId">>): Promise<Folder>;
  moveFolderToRecycleBin(id: ID): Promise<void>;
  restoreFolder(id: ID): Promise<void>;
  purgeFolder(id: ID): Promise<void>;
  upload(input: UploadDocumentInput): Promise<DocumentRecord>;
  updateDocument(id: ID, patch: Partial<Pick<DocumentRecord, "name" | "category" | "ownerTeam" | "description" | "tags" | "folderId">>): Promise<DocumentRecord>;
  setFavourite(id: ID, favourite: boolean): Promise<DocumentRecord>;
  markOpened(id: ID): Promise<void>;
  replaceVersion(id: ID, file: File, note?: string): Promise<DocumentRecord>;
  moveToRecycleBin(id: ID): Promise<void>;
  restore(id: ID): Promise<void>;
  purge(id: ID): Promise<void>;
  getFile(blobId: ID): Promise<Blob | undefined>;
}

/* Learning ------------------------------------------------------------- */

export interface LearningRepository {
  listCourses(): Promise<Course[]>;
  /** When competence.required is true, an empty draft final test is created and linked as finalTestId. */
  createCourse(input: Pick<Course, "title" | "summary" | "collection" | "level" | "tags"> & { competence: CourseCompetence }): Promise<Course>;
  /** Publishing is refused while a required final test, or any module quiz, has no questions. */
  updateCourse(id: ID, patch: Partial<Pick<Course, "title" | "summary" | "collection" | "level" | "status" | "tags">>): Promise<Course>;
  /** Changes the competence settings for future awards; existing competence records are never changed. */
  updateCompetence(courseId: ID, competence: CourseCompetence): Promise<Course>;
  addModule(courseId: ID, title: string): Promise<Course>;
  updateModule(courseId: ID, moduleId: ID, title: string): Promise<Course>;
  removeModule(courseId: ID, moduleId: ID): Promise<Course>;
  addLesson(courseId: ID, moduleId: ID, lesson: Omit<Lesson, "id">): Promise<Course>;
  updateLesson(courseId: ID, lessonId: ID, patch: Partial<Omit<Lesson, "id">>): Promise<Course>;
  removeLesson(courseId: ID, lessonId: ID): Promise<Course>;
  moveLesson(courseId: ID, lessonId: ID, direction: -1 | 1): Promise<Course>;

  listAssessments(): Promise<Assessment[]>;
  /** Creates the course's final test (rejected when it already has one). */
  createAssessment(courseId: ID, title: string): Promise<Assessment>;
  /** Creates a published module quiz (pass mark 70, unlimited attempts); one per module. */
  createModuleQuiz(courseId: ID, moduleId: ID): Promise<Assessment>;
  updateAssessment(id: ID, patch: Partial<Pick<Assessment, "title" | "passMark" | "maxAttempts" | "status">>): Promise<Assessment>;
  saveQuestion(assessmentId: ID, question: Omit<Question, "id"> & { id?: ID }): Promise<Assessment>;
  /** Rejected when it would leave a published final test or module quiz without questions. */
  removeQuestion(assessmentId: ID, questionId: ID): Promise<Assessment>;
  deleteAssessment(id: ID): Promise<void>;

  listAssignments(): Promise<LearningAssignment[]>;
  assignCourse(courseId: ID, userIds: ID[], dueDate: string | null, required: boolean): Promise<LearningAssignment[]>;
  removeAssignment(id: ID): Promise<void>;

  listProgress(): Promise<LearningProgress[]>;
  completeLesson(courseId: ID, lessonId: ID): Promise<LearningProgress>;
  /** revealAnswers is true for module quizzes and for a passed final test only. */
  submitAssessment(assessmentId: ID, answers: number[]): Promise<AssessmentAttempt & { revealAnswers: boolean }>;

  /**
   * Competence records scoped to the actor: learning.author, people.manage (HR) and settings.manage
   * (system admin) holders see everyone; holders of only learning.assign (managers) see their reporting
   * line (users whose managerId is them) plus their own; everyone else sees only their own records.
   * Expiry is refreshed first.
   */
  listCompetence(): Promise<CompetenceRecord[]>;
  grantAttempts(courseId: ID, userId: ID, extra: number, reason: string): Promise<CompetenceRecord>;

  listSessions(): Promise<TrainingSession[]>;
  createSession(input: Input<TrainingSession>): Promise<TrainingSession>;
  updateSession(id: ID, patch: Partial<Input<TrainingSession>>): Promise<TrainingSession>;
  deleteSession(id: ID): Promise<void>;
  setRegistration(sessionId: ID, registered: boolean): Promise<TrainingSession>;

  listCertifications(): Promise<Certification[]>;
  createCertification(input: Omit<Input<Certification>, "userId">): Promise<Certification>;
  updateCertification(id: ID, patch: Partial<Input<Certification>>): Promise<Certification>;
  deleteCertification(id: ID): Promise<void>;
}

/* Compliance ----------------------------------------------------------- */

export interface ComplianceRepository {
  listPolicies(): Promise<Policy[]>;
  createPolicy(input: Pick<Policy, "title" | "code" | "domain" | "ownerTeam" | "requiresAcknowledgement" | "reviewDate"> & { summary: string; body: string }): Promise<Policy>;
  updatePolicy(id: ID, patch: Partial<Pick<Policy, "title" | "code" | "domain" | "ownerTeam" | "requiresAcknowledgement" | "reviewDate">>): Promise<Policy>;
  publishPolicyVersion(id: ID, input: { version: string; summary: string; body: string; dueDate: string }): Promise<Policy>;
  archivePolicy(id: ID): Promise<Policy>;

  listAcknowledgements(): Promise<Acknowledgement[]>;
  acknowledgePolicy(policyId: ID): Promise<Acknowledgement>;

  listDeclarations(): Promise<Declaration[]>;
  createDeclarationRequirement(input: { userId: ID; dueDate: string }): Promise<Declaration>;
  submitDeclaration(id: ID, statements: DeclarationStatement[]): Promise<Declaration>;

  listObligations(): Promise<ComplianceObligation[]>;
  createObligation(input: Omit<Input<ComplianceObligation>, "status" | "assignedBy" | "completedAt" | "withdrawnReason">): Promise<ComplianceObligation>;
  updateObligation(id: ID, patch: Partial<Pick<ComplianceObligation, "title" | "description" | "dueDate" | "status" | "assigneeId" | "domain">>): Promise<ComplianceObligation>;
  withdrawObligation(id: ID, reason: string): Promise<ComplianceObligation>;

  listAssessments(): Promise<ComplianceAssessment[]>;
  createAssessment(input: Input<ComplianceAssessment>): Promise<ComplianceAssessment>;
  updateAssessment(id: ID, patch: Partial<Input<ComplianceAssessment>>): Promise<ComplianceAssessment>;
  deleteAssessment(id: ID): Promise<void>;

  listIncidents(): Promise<Incident[]>;
  createIncident(input: Pick<Incident, "title" | "domain" | "severity" | "description">): Promise<Incident>;
  updateIncident(id: ID, patch: Partial<Pick<Incident, "title" | "domain" | "severity" | "status" | "description">>): Promise<Incident>;

  listEvents(): Promise<ComplianceEvent[]>;
}

/* Performance ---------------------------------------------------------- */

export interface PerformanceRepository {
  listReviews(): Promise<PerformanceReview[]>;
  createReview(input: Pick<PerformanceReview, "userId" | "period" | "scheduledFor">): Promise<PerformanceReview>;
  updateReview(id: ID, patch: Partial<Pick<PerformanceReview, "status" | "rating" | "outcome" | "scheduledFor">>): Promise<PerformanceReview>;
  addReviewComment(id: ID, body: string): Promise<PerformanceReview>;
  deleteReview(id: ID): Promise<void>;

  listDevelopmentPlans(): Promise<DevelopmentPlan[]>;
  createDevelopmentPlan(input: Pick<DevelopmentPlan, "title" | "period" | "goals">): Promise<DevelopmentPlan>;
  updateDevelopmentPlan(id: ID, patch: Partial<Pick<DevelopmentPlan, "title" | "period" | "stage" | "status" | "goals" | "managerComment">>): Promise<DevelopmentPlan>;
  deleteDevelopmentPlan(id: ID): Promise<void>;

  listExternalTraining(): Promise<ExternalTraining[]>;
  createExternalTraining(input: Omit<Input<ExternalTraining>, "userId" | "completedAt" | "supportingDocumentIds">): Promise<ExternalTraining>;
  updateExternalTraining(id: ID, patch: Partial<Omit<Input<ExternalTraining>, "userId">>): Promise<ExternalTraining>;
  deleteExternalTraining(id: ID): Promise<void>;

  listFundingRequests(): Promise<FundingRequest[]>;
  createFundingRequest(input: Pick<FundingRequest, "programme" | "provider" | "amount" | "justification"> & { submit: boolean }): Promise<FundingRequest>;
  updateFundingRequest(id: ID, patch: Partial<Pick<FundingRequest, "programme" | "provider" | "amount" | "justification" | "status">>): Promise<FundingRequest>;
  deleteFundingRequest(id: ID): Promise<void>;

  listSnapshots(): Promise<PerformanceSnapshot[]>;

  listSavedReports(): Promise<SavedReport[]>;
  saveReport(input: Pick<SavedReport, "name" | "kind" | "period">): Promise<SavedReport>;
  updateSavedReport(id: ID, patch: Partial<Pick<SavedReport, "name" | "starred" | "generatedAt" | "period">>): Promise<SavedReport>;
  deleteSavedReport(id: ID): Promise<void>;
}

/* KPI agreements --------------------------------------------------------- */

export type KpiObjectiveInput = Pick<KpiObjective, "title" | "description" | "focusArea" | "weight" | "target" | "unit" | "criteria" | "component"> & { id?: ID };

/**
 * Digital KPI agreements. Each call acts as the signed-in user; the backend must
 * verify identity and role. Attestations in the prototype are simulated.
 */
export interface KpiRepository {
  listAgreements(): Promise<KpiAgreement[]>;
  createAgreement(input: { employeeId: ID; title: string; cycle: string; periodStart: string; periodEnd: string; objectives: KpiObjectiveInput[] }): Promise<KpiAgreement>;
  updateDraft(id: ID, input: { title: string; periodStart: string; periodEnd: string; objectives: KpiObjectiveInput[] }): Promise<KpiAgreement>;
  submitToEmployee(id: ID, amendmentSummary?: string): Promise<KpiAgreement>;
  requestAmendment(id: ID, reason: string): Promise<KpiAgreement>;
  employeeSign(id: ID, intent: string): Promise<KpiAgreement>;
  managerSign(id: ID, intent: string): Promise<KpiAgreement>;
  recordProgress(id: ID, objectiveId: ID, input: { value: number; comment: string; evidence?: File | null }): Promise<KpiAgreement>;
  addQuarterlyReview(id: ID, input: { quarter: "Q1" | "Q2" | "Q3" | "Q4"; feedback: string; ratings: KpiObjectiveRating[] }): Promise<KpiAgreement>;
  submitSelfAssessment(id: ID, input: { ratings: KpiObjectiveRating[]; comment: string }): Promise<KpiAgreement>;
  submitManagerAssessment(id: ID, input: { ratings: KpiObjectiveRating[]; comment: string; overallRating: number }): Promise<KpiAgreement>;
  acknowledgeFinal(id: ID, input: { intent: string; disagreement?: string }): Promise<KpiAgreement>;
  resolveDispute(id: ID, resolution: string): Promise<KpiAgreement>;
  withdraw(id: ID, reason: string): Promise<KpiAgreement>;
  deleteDraft(id: ID): Promise<void>;
  archive(id: ID): Promise<KpiAgreement>;
  getEvidence(blobId: ID): Promise<Blob | undefined>;
  listTemplates(): Promise<KpiTemplate[]>;
  saveTemplate(input: { id?: ID; name: string; description: string; objectives: KpiTemplate["objectives"] }): Promise<KpiTemplate>;
  deleteTemplate(id: ID): Promise<void>;
}

/* My Work ------------------------------------------------------------------ */

export type WorkItemInput = Pick<WorkItem, "title" | "description" | "priority" | "status" | "plannedDate" | "dueDate" | "blocker" | "personal"> & Partial<Pick<WorkItem, "estimatedHours">>;
export type WorkEntryInput = Pick<WorkEntry, "date" | "category" | "title" | "description" | "taskId">;
export type WorkAchievementInput = Pick<WorkAchievement, "date" | "title" | "description" | "impact" | "category">;
export interface ObjectiveRef {
  agreementId: ID;
  objectiveId: ID;
}

/**
 * Employee-owned work records. Every mutation is limited to the record owner; a
 * backend must enforce the same rule server-side. Records linked to a completed
 * agreement or submitted review are locked: edits are refused, corrections append.
 * Planning data may later be synchronised from HiVE; this contract does not own projects.
 */
export interface WorkRepository {
  listItems(): Promise<WorkItem[]>;
  createItem(input: WorkItemInput): Promise<WorkItem>;
  updateItem(id: ID, patch: Partial<WorkItemInput>): Promise<WorkItem>;
  deleteItem(id: ID): Promise<void>;
  carryForward(ids: ID[], toDate: string): Promise<WorkItem[]>;

  listEntries(): Promise<WorkEntry[]>;
  createEntry(input: WorkEntryInput): Promise<WorkEntry>;
  updateEntry(id: ID, patch: Partial<WorkEntryInput>): Promise<WorkEntry>;
  deleteEntry(id: ID): Promise<void>;

  listAchievements(): Promise<WorkAchievement[]>;
  createAchievement(input: WorkAchievementInput): Promise<WorkAchievement>;
  updateAchievement(id: ID, patch: Partial<WorkAchievementInput>): Promise<WorkAchievement>;
  deleteAchievement(id: ID): Promise<void>;

  addCorrection(recordType: WorkRecordType, id: ID, text: string): Promise<void>;

  listLinks(): Promise<WorkKpiLink[]>;
  setLinks(recordType: WorkRecordType, recordId: ID, objectives: ObjectiveRef[]): Promise<WorkKpiLink[]>;

  listAttachments(): Promise<EvidenceAttachment[]>;
  addAttachment(recordType: WorkRecordType, recordId: ID, input: { file?: File; url?: string; name?: string }): Promise<EvidenceAttachment>;
  removeAttachment(id: ID): Promise<void>;
  getAttachmentFile(blobId: ID): Promise<Blob | undefined>;

  listAudit(): Promise<WorkAuditEvent[]>;
}

/** Performance evidence and annual review drafts built from work records. */
export interface EvidenceRepository {
  /**
   * Work records relevant to one agreement, filtered for the viewer: the employee sees
   * their own records; the manager sees only KPI-linked records, blockers and escalations.
   * Personal notes are never returned to anyone but the owner.
   */
  getAgreementWork(agreementId: ID): Promise<{ items: WorkItem[]; entries: WorkEntry[]; achievements: WorkAchievement[]; links: WorkKpiLink[]; attachments: EvidenceAttachment[] }>;
  listAnnualReviews(): Promise<AnnualReview[]>;
  /** Deterministic aggregation; no AI and no automatic ratings. */
  generateAnnualReview(agreementId: ID): Promise<AnnualReview>;
  updateAnnualReview(id: ID, patch: Pick<AnnualReview, "employeeComments" | "omittedEvidence">): Promise<AnnualReview>;
  /** Freezes the draft as an immutable snapshot and shares it with the manager. */
  submitAnnualReview(id: ID): Promise<AnnualReview>;
}

/* Team performance & capacity ------------------------------------------------ */

export interface TeamSnapshot {
  /** Only the signed-in manager's authorised reporting line. */
  members: User[];
  /** Non-personal work records of those members. Personal notes are never returned. */
  items: WorkItem[];
  /** Documented challenges and escalations only. */
  entries: WorkEntry[];
  profiles: CapacityProfile[];
  availability: AvailabilityPeriod[];
  supportActions: SupportAction[];
}

/**
 * Manager-side workload operations. Every change notifies the affected employee and
 * is recorded in the work audit trail. Managers can only change manager-assigned
 * commitments; employee-owned records are read-only (clarification can be requested).
 * Future: workload may be synchronised from HiVE; tasks owned by HiVE are not duplicated.
 */
export interface TeamRepository {
  getTeamSnapshot(): Promise<TeamSnapshot>;
  assignTask(employeeId: ID, input: Pick<WorkItem, "title" | "description" | "priority" | "plannedDate" | "dueDate" | "estimatedHours">): Promise<WorkItem>;
  updateAllocation(taskId: ID, patch: Partial<Pick<WorkItem, "priority" | "dueDate" | "estimatedHours">>, note: string): Promise<WorkItem>;
  reassignTask(taskId: ID, toUserId: ID, note: string): Promise<WorkItem>;
  withdrawAllocation(taskId: ID, note: string): Promise<WorkItem>;
  requestClarification(taskId: ID, message: string): Promise<SupportAction>;
  reviewBlocker(taskId: ID, note: string): Promise<SupportAction>;
  createSupportAction(input: Pick<SupportAction, "employeeId" | "type" | "note" | "taskId">): Promise<SupportAction>;
  updateSupportAction(id: ID, patch: Partial<Pick<SupportAction, "note" | "status">>): Promise<SupportAction>;
  deleteSupportAction(id: ID): Promise<void>;
  saveCapacityProfile(userId: ID, input: Pick<CapacityProfile, "weeklyHours" | "reservedWeeklyHours" | "note">): Promise<CapacityProfile>;
  createAvailability(input: Omit<AvailabilityPeriod, "id" | "createdAt" | "updatedAt">): Promise<AvailabilityPeriod>;
  deleteAvailability(id: ID): Promise<void>;
}

/* Organisation, people, settings and system ----------------------------- */

export interface OrganisationRepository {
  getOrganisation(): Promise<Organisation>;
  updateOrganisation(patch: Partial<Omit<Organisation, "id" | "createdAt" | "updatedAt">>): Promise<Organisation>;

  listUsers(): Promise<User[]>;
  createUser(input: Pick<User, "firstName" | "lastName" | "email" | "jobTitle" | "departmentId" | "roleKey" | "employmentStartDate">): Promise<User>;
  updateUser(id: ID, patch: Partial<Pick<User, "firstName" | "lastName" | "email" | "jobTitle" | "departmentId" | "roleKey" | "employmentStartDate" | "status">>): Promise<User>;

  listRoles(): Promise<Role[]>;
  updateRolePermissions(id: ID, permissions: Permission[]): Promise<Role>;

  listDepartments(): Promise<Department[]>;
  createDepartment(name: string): Promise<Department>;
  updateDepartment(id: ID, name: string): Promise<Department>;
  deleteDepartment(id: ID): Promise<void>;

  listIntegrations(): Promise<Integration[]>;
}

export interface SystemRepository {
  listNotifications(): Promise<Notification[]>;
  markNotificationRead(id: ID, read: boolean): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  getPreferences(): Promise<NotificationPreferences>;
  updatePreferences(patch: Partial<Omit<NotificationPreferences, "id" | "userId" | "createdAt" | "updatedAt">>): Promise<NotificationPreferences>;
  listAuditEvents(): Promise<AuditEvent[]>;
  resetDemoData(): Promise<void>;
}

export interface Repositories {
  documents: DocumentsRepository;
  learning: LearningRepository;
  compliance: ComplianceRepository;
  performance: PerformanceRepository;
  kpis: KpiRepository;
  work: WorkRepository;
  journey: JourneyRepository;
  intelligence: IntelligenceRepository;
  evidence: EvidenceRepository;
  team: TeamRepository;
  explore: ExploreRepository;
  awards: AwardsRepository;
  office: OfficeRepository;
  organisation: OrganisationRepository;
  system: SystemRepository;
}


