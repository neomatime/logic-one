import type {
  Acknowledgement,
  Assessment,
  AuditEvent,
  Certification,
  CompetenceRecord,
  ComplianceAssessment,
  ComplianceEvent,
  ComplianceObligation,
  Course,
  Declaration,
  Department,
  DevelopmentPlan,
  DocumentRecord,
  ExternalTraining,
  Folder,
  FundingRequest,
  Incident,
  Integration,
  AnnualReview,
  AvailabilityPeriod,
  CapacityProfile,
  SupportAction,
  EvidenceAttachment,
  KpiAgreement,
  KpiTemplate,
  LearningAssignment,
  LearningProgress,
  Notification,
  NotificationPreferences,
  Organisation,
  PerformanceReview,
  PerformanceSnapshot,
  Policy,
  Role,
  SavedReport,
  TrainingSession,
  User,
  WorkAchievement,
  WorkAuditEvent,
  OfficeDraft,
  WorkEntry,
  WorkItem,
  WorkKpiLink,
  DevelopmentArea,
  EmploymentRecord,
  JourneyItem,
  JourneyProfile,
  PortfolioEntry,
} from "@/types/domain";
import type { BusinessMonth, HubConfig, IntelActivity, IntelDashboard, IntelDataset, IntelInsight, IntelReport, IntelSchedule, IntelSource, IntelUserState } from "@/types/intelligence";
import type { Award, AwardNomination, AwardVote, CultureItem, JobApplication, NewsArticle, OrganisationConfig, PeopleProfile, Product, ShopOrder, Vacancy } from "@/types/explore";
import { createClock, stamp } from "../factories";
import { seedDocuments, seedFolders } from "./documents";
import { seedAssessments, seedCertifications, seedCourses, seedLearningRecords, seedTrainingSessions } from "./learning";
import { CURRENT_USER_ID, seedDepartments, seedOrganisation, seedRoles, seedUsers } from "./people";
import { seedComplianceAssessments, seedComplianceEvents, seedComplianceRecords, seedIncidents, seedPolicies } from "./compliance";
import { seedKpiAgreements, seedKpiTemplates } from "./kpis";
import { seedMyWork } from "./my-work";
import { seedJourney } from "./journey";
import { seedIntelligence } from "./intelligence";
import { seedTeamPerformance } from "./team-performance";
import { seedAwards } from "./awards";
import { seedExplore } from "./explore-organisation";
import { seedDevelopmentPlans, seedExternalTraining, seedFundingRequests, seedReviews, seedSavedReports, seedSnapshots } from "./performance";

export interface SeedData {
  organisation: Organisation[];
  roles: Role[];
  departments: Department[];
  users: User[];
  preferences: NotificationPreferences[];
  folders: Folder[];
  documents: DocumentRecord[];
  courses: Course[];
  assessments: Assessment[];
  learningAssignments: LearningAssignment[];
  learningProgress: LearningProgress[];
  competenceRecords: CompetenceRecord[];
  trainingSessions: TrainingSession[];
  certifications: Certification[];
  policies: Policy[];
  acknowledgements: Acknowledgement[];
  declarations: Declaration[];
  obligations: ComplianceObligation[];
  complianceAssessments: ComplianceAssessment[];
  incidents: Incident[];
  complianceEvents: ComplianceEvent[];
  kpiAgreements: KpiAgreement[];
  kpiTemplates: KpiTemplate[];
  workItems: WorkItem[];
  workEntries: WorkEntry[];
  workAchievements: WorkAchievement[];
  journeyProfiles: JourneyProfile[];
  journeyItems: JourneyItem[];
  developmentAreas: DevelopmentArea[];
  portfolioEntries: PortfolioEntry[];
  employmentRecords: EmploymentRecord[];
  businessMonths: BusinessMonth[];
  intelSources: IntelSource[];
  intelDatasets: IntelDataset[];
  intelDashboards: IntelDashboard[];
  intelReports: IntelReport[];
  intelInsights: IntelInsight[];
  intelSchedules: IntelSchedule[];
  hubConfigs: HubConfig[];
  intelUserStates: IntelUserState[];
  intelActivity: IntelActivity[];
  workKpiLinks: WorkKpiLink[];
  evidenceAttachments: EvidenceAttachment[];
  workAuditEvents: WorkAuditEvent[];
  annualReviews: AnnualReview[];
  capacityProfiles: CapacityProfile[];
  availability: AvailabilityPeriod[];
  supportActions: SupportAction[];
  exploreConfigs: OrganisationConfig[];
  peopleProfiles: PeopleProfile[];
  cultureItems: CultureItem[];
  vacancies: Vacancy[];
  jobApplications: JobApplication[];
  newsArticles: NewsArticle[];
  products: Product[];
  shopOrders: ShopOrder[];
  awards: Award[];
  awardNominations: AwardNomination[];
  awardVotes: AwardVote[];
  officeDrafts: OfficeDraft[];
  reviews: PerformanceReview[];
  developmentPlans: DevelopmentPlan[];
  externalTraining: ExternalTraining[];
  fundingRequests: FundingRequest[];
  snapshots: PerformanceSnapshot[];
  savedReports: SavedReport[];
  notifications: Notification[];
  auditEvents: AuditEvent[];
  integrations: Integration[];
}

export { CURRENT_USER_ID };

export function createSeedData(now = new Date()): SeedData {
  const clock = createClock(now);
  const users = seedUsers(clock);
  const userIds = users.map((u) => u.id);
  const { assignments, progress, competenceRecords } = seedLearningRecords(clock, userIds);
  const policies = seedPolicies(clock);
  const compliance = seedComplianceRecords(clock, users, policies, progress);
  const myWork = seedMyWork(clock);
  const departments = seedDepartments(clock);
  const team = seedTeamPerformance(clock, users);

  const notifications: Notification[] = (
    [
      ["Information Security Policy v3.0 published", "Please review and acknowledge the updated policy by today.", "/compliance/policies", "compliance", false, 0],
      ["Cybersecurity training due in 5 days", "Complete Cybersecurity Essentials to stay compliant.", "/learning", "learning", false, 1],
      ["Q4 performance review scheduled", "Your review with Lerato Dlamini is booked for tomorrow at 14:00.", "/performance", "performance", false, 1],
      ["Funding request received", "Your Azure Solutions Architect exam request is awaiting approval.", "/performance/individual-development", "performance", true, 4],
      ["Risk Register updated", "Ayesha Patel uploaded a new version of the Risk Register.", "/documents/f-compliance", "documents", true, 5],
    ] as const
  ).map(([title, body, href, category, read, daysAgo], i) => ({
    id: `ntf-${i + 1}`,
    userId: CURRENT_USER_ID,
    title,
    body,
    href,
    category,
    read,
    ...stamp(clock, daysAgo),
  }));

  const auditEvents: AuditEvent[] = (
    [
      ["u-ayesha", "policy.published", "Policy", "pol-infosec", "Published Information Security Policy v3.0", 2],
      ["u-ayesha", "obligation.assigned", "ComplianceObligation", "obl-1", "Assigned policy acknowledgement to all employees", 2],
      ["u-megan", "course.updated", "Course", "c-logic-one", "Updated LOGIC ONE Fundamentals lesson order", 6],
      ["u-pieter", "settings.updated", "Organisation", "org-himark", "Changed session timeout to 30 minutes", 9],
      ["u-lerato", "role.changed", "User", "u-tumi", "Granted Manager role to Tumi Sithole", 12],
      [CURRENT_USER_ID, "document.uploaded", "Document", "doc-1", "Uploaded HIMARK Code of Conduct v3", 0],
    ] as const
  ).map(([actorId, action, entityType, entityId, summary, daysAgo], i) => ({
    id: `audit-seed-${i + 1}`,
    actorId,
    action,
    entityType,
    entityId,
    summary,
    ...stamp(clock, daysAgo),
  }));

  const integrations: Integration[] = (
    [
      ["Microsoft Entra ID", "Single sign-on and user provisioning. Planned for the backend phase.", "Identity"],
      ["Microsoft 365", "SharePoint document sync, Outlook calendar and Teams notifications.", "Productivity"],
      ["HR Information System", "Employee records, departments and employment dates.", "HR"],
      ["LOGIC ONE API", "REST API for reporting and partner integrations.", "API"],
    ] as const
  ).map(([name, description, category], i) => ({
    id: `int-${i + 1}`,
    name,
    description,
    category,
    status: "planned",
    ...stamp(clock, 100),
  }));

  return {
    organisation: seedOrganisation(clock),
    roles: seedRoles(clock),
    departments,
    users,
    preferences: [
      {
        id: `pref-${CURRENT_USER_ID}`,
        userId: CURRENT_USER_ID,
        learningUpdates: true,
        performanceReminders: true,
        complianceAlerts: true,
        documentActivity: false,
        digestFrequency: "weekly",
        ...stamp(clock, 100),
      },
    ],
    folders: seedFolders(clock),
    documents: seedDocuments(clock),
    courses: seedCourses(clock),
    assessments: seedAssessments(clock),
    learningAssignments: assignments,
    learningProgress: progress,
    competenceRecords,
    trainingSessions: seedTrainingSessions(clock),
    certifications: seedCertifications(clock),
    policies,
    acknowledgements: compliance.acknowledgements,
    declarations: compliance.declarations,
    obligations: compliance.obligations,
    complianceAssessments: seedComplianceAssessments(clock),
    incidents: seedIncidents(clock),
    complianceEvents: seedComplianceEvents(clock),
    kpiAgreements: seedKpiAgreements(clock, users),
    kpiTemplates: seedKpiTemplates(clock),
    ...myWork,
    ...seedJourney(clock, users, departments),
    ...seedIntelligence(clock),
    workItems: [...myWork.workItems, ...team.teamItems],
    workEntries: [...myWork.workEntries, ...team.teamEntries],
    capacityProfiles: team.capacityProfiles,
    availability: team.availability,
    supportActions: team.supportActions,
    ...seedExplore(clock),
    ...seedAwards(clock),
    officeDrafts: [],
    workAuditEvents: [],
    annualReviews: [],
    reviews: seedReviews(clock, users),
    developmentPlans: seedDevelopmentPlans(clock, users),
    externalTraining: seedExternalTraining(clock),
    fundingRequests: seedFundingRequests(clock),
    snapshots: seedSnapshots(clock),
    savedReports: seedSavedReports(clock),
    notifications,
    auditEvents,
    integrations,
  };
}
