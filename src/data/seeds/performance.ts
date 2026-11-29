import type {
  DevelopmentPlan,
  ExternalTraining,
  FundingRequest,
  PerformanceReview,
  PerformanceSnapshot,
  SavedReport,
  User,
} from "@/types/domain";
import { quarterLabel } from "@/lib/dates";
import { createRandom, stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

export function seedReviews(clock: SeedClock, users: User[]): PerformanceReview[] {
  const rand = createRandom(5);
  const period = quarterLabel(clock.now);
  const previous = quarterLabel(new Date(clock.now.getFullYear(), clock.now.getMonth() - 3, 1));
  return users.flatMap((user, i) => {
    const reviewer = user.id === CURRENT_USER_ID ? "u-lerato" : CURRENT_USER_ID;
    const current: PerformanceReview = {
      id: `rev-${user.id}-current`,
      userId: user.id,
      reviewerId: reviewer,
      period,
      status: user.id === CURRENT_USER_ID ? "in-progress" : rand.pick(["draft", "in-progress", "submitted"] as const),
      rating: null,
      outcome: null,
      scheduledFor: user.id === CURRENT_USER_ID ? clock.iso(1, 14) : clock.iso(rand.int(2, 25), 10 + (i % 6)),
      comments:
        user.id === CURRENT_USER_ID
          ? [{ id: "rc-1", authorId: "u-lerato", body: "Self-assessment received. Let's focus on delivery timelines and the MBA workload in our session.", createdAt: clock.iso(-2, 10) }]
          : [],
      finalisedAt: null,
      ...stamp(clock, 14),
    };
    const past: PerformanceReview = {
      id: `rev-${user.id}-previous`,
      userId: user.id,
      reviewerId: reviewer,
      period: previous,
      status: "finalised",
      rating: user.id === CURRENT_USER_ID ? 4 : rand.int(3, 5),
      outcome: "Meets or exceeds expectations. Development focus agreed for next period.",
      scheduledFor: clock.iso(-85, 10),
      comments: [{ id: `rc-${user.id}-p`, authorId: reviewer, body: "Strong quarter. Keep building on stakeholder engagement.", createdAt: clock.iso(-84, 12) }],
      finalisedAt: clock.iso(-80, 16),
      ...stamp(clock, 85),
    };
    return [current, past];
  });
}

export function seedDevelopmentPlans(clock: SeedClock, users: User[]): DevelopmentPlan[] {
  const rand = createRandom(12);
  const stages = ["define-goals", "approve-plan", "in-progress", "in-progress", "complete-review"] as const;
  return users.map((user) => {
    const isJohn = user.id === CURRENT_USER_ID;
    const stage = isJohn ? "in-progress" : rand.pick(stages);
    const goals = isJohn
      ? [
          { id: "g1", title: "Complete MBA semester 3 modules", done: true },
          { id: "g2", title: "Pass CBAP certification exam", done: true },
          { id: "g3", title: "Lead the VESPER operations rollout", done: false },
        ]
      : [
          { id: "g1", title: "Complete role-based learning path", done: stage !== "define-goals" && rand.chance(0.7) },
          { id: "g2", title: "Obtain one professional certification", done: stage === "complete-review" },
          { id: "g3", title: "Mentor a new team member", done: rand.chance(0.4) },
        ];
    return {
      id: `dp-${user.id}`,
      userId: user.id,
      title: isJohn ? "Operations Leadership Development Plan" : `${user.jobTitle} Development Plan`,
      period: String(clock.now.getFullYear()),
      stage,
      status: "active" as const,
      goals,
      managerComment: isJohn ? "Agreed. Balance study leave with Q1 delivery commitments." : undefined,
      ...stamp(clock, 120),
    };
  });
}

type TrainingSpec = [userId: string, programme: string, provider: string, type: ExternalTraining["type"], level: ExternalTraining["qualificationLevel"], focus: ExternalTraining["focusArea"], startDays: number, targetDays: number, progress: number, status: ExternalTraining["status"], cost: number];

const TRAINING: TrainingSpec[] = [
  [CURRENT_USER_ID, "Master of Business Administration (MBA)", "University of the Witwatersrand", "Academic", "MBA", "Business & Leadership", -420, 670, 65, "in-progress", 98000],
  [CURRENT_USER_ID, "Certified Business Analysis Professional (CBAP)", "IIBA", "Certification", "Professional", "Professional Certifications", -150, 106, 80, "in-progress", 12500],
  [CURRENT_USER_ID, "Microsoft Azure Solutions Architect", "Microsoft", "Certification", "Professional", "Technology & Digital", -60, 91, 40, "in-progress", 8200],
  [CURRENT_USER_ID, "Honours in Operations Management", "University of Pretoria", "Academic", "Honours", "Operations & Industry", -700, -35, 100, "completed", 46000],
  ["u-naledi", "Lean Six Sigma Black Belt", "IASSC", "Certification", "Professional", "Operations & Industry", -90, 120, 55, "in-progress", 18500],
  ["u-thabo", "AWS Solutions Architect - Professional", "Amazon Web Services", "Certification", "Professional", "Technology & Digital", -40, 60, 35, "in-progress", 6800],
  ["u-kagiso", "Postgraduate Diploma in Mining Engineering", "University of Johannesburg", "Academic", "Diploma", "Operations & Industry", -200, 160, 60, "in-progress", 42000],
  ["u-lerato", "Master of Management in Human Resources", "University of Cape Town", "Academic", "Master's", "Business & Leadership", -300, 400, 45, "in-progress", 64000],
  ["u-ayesha", "Certificate in Compliance Management", "Compliance Institute Southern Africa", "Short Course", "Certificate", "Professional Certifications", -30, 75, 30, "in-progress", 9800],
  ["u-pieter", "CISSP", "ISC2", "Certification", "Professional", "Technology & Digital", -100, 50, 70, "in-progress", 11000],
  ["u-sipho", "Project Management Professional (PMP)", "PMI", "Certification", "Professional", "Professional Certifications", -80, 70, 50, "in-progress", 9500],
  ["u-megan", "Advanced Diploma in Instructional Design", "Stellenbosch University", "Academic", "Diploma", "Business & Leadership", -150, 210, 40, "in-progress", 21000],
  ["u-zanele", "CBAP", "IIBA", "Certification", "Professional", "Professional Certifications", -20, 180, 15, "in-progress", 12500],
  ["u-ruan", "Databricks Data Engineer Professional", "Databricks", "Certification", "Professional", "Technology & Digital", -45, 40, 65, "in-progress", 5200],
  ["u-palesa", "Mine Health and Safety Certificate", "MQA", "Short Course", "Certificate", "Operations & Industry", -60, 30, 85, "in-progress", 7400],
  ["u-anele", "Google UX Design Certificate", "Coursera", "Short Course", "Certificate", "Technology & Digital", -70, 20, 90, "in-progress", 3900],
  ["u-tumi", "Executive Leadership Programme", "GIBS Business School", "Short Course", "Certificate", "Business & Leadership", -30, 150, 20, "in-progress", 38000],
  ["u-thabo", "Kubernetes Administrator (CKA)", "Linux Foundation", "Certification", "Professional", "Technology & Digital", -200, -20, 100, "completed", 5600],
  ["u-naledi", "Honours in Industrial Engineering", "University of Pretoria", "Academic", "Honours", "Operations & Industry", -500, -60, 100, "completed", 39000],
  ["u-ayesha", "POPIA Practitioner", "Information Regulator Training Partner", "Certification", "Professional", "Professional Certifications", -120, -45, 100, "completed", 6500],
  ["u-ruan", "Azure Data Fundamentals", "Microsoft", "Certification", "Professional", "Technology & Digital", -90, -70, 100, "completed", 1800],
  ["u-sipho", "Agile Delivery Foundations", "APMG", "Short Course", "Certificate", "Professional Certifications", -70, -30, 100, "completed", 4200],
];

export function seedExternalTraining(clock: SeedClock): ExternalTraining[] {
  return TRAINING.map(([userId, programme, provider, type, qualificationLevel, focusArea, startDays, targetDays, progress, status, cost], i) => {
    const milestones =
      userId === CURRENT_USER_ID && programme.startsWith("Master")
        ? [
            { id: "m1", title: "MBA - Semester Submission", dueDate: clock.iso(19, 17), done: false },
            { id: "m2", title: "MBA - Research Proposal", dueDate: clock.iso(140, 17), done: false },
            { id: "m3", title: "MBA - Semester 2 Exams", dueDate: clock.iso(-150, 17), done: true },
          ]
        : userId === CURRENT_USER_ID && programme.startsWith("Certified")
          ? [{ id: "m1", title: "CBAP® - Exam Window", dueDate: clock.iso(106, 9), done: false }]
          : userId === CURRENT_USER_ID && programme.startsWith("Microsoft")
            ? [{ id: "m1", title: "Azure Architect - Certification Exam", dueDate: clock.iso(91, 9), done: false }]
            : status === "in-progress"
              ? [{ id: "m1", title: `${programme.split(" ")[0]} - Next Assessment`, dueDate: clock.iso(Math.min(targetDays, 30 + (i % 5) * 9), 17), done: false }]
              : [];
    return {
      id: `ext-${i + 1}`,
      userId,
      programme,
      provider,
      type,
      qualificationLevel,
      focusArea,
      startDate: clock.iso(startDays),
      targetCompletion: clock.iso(targetDays),
      progress,
      status,
      cost,
      milestones,
      supportingDocumentIds: [],
      completedAt: status === "completed" ? clock.iso(targetDays) : null,
      ...stamp(clock, -startDays),
    };
  });
}

export function seedFundingRequests(clock: SeedClock): FundingRequest[] {
  const rows: [string, string, string, number, string, FundingRequest["status"], number][] = [
    [CURRENT_USER_ID, "Master of Business Administration (MBA) - Year 2", "University of the Witwatersrand", 49000, "Second-year tuition for the approved MBA programme.", "approved", -60],
    [CURRENT_USER_ID, "Certified Business Analysis Professional (CBAP)", "IIBA", 12500, "Exam and preparation course aligned to the operations analysis role.", "approved", -150],
    [CURRENT_USER_ID, "Microsoft Azure Solutions Architect exam", "Microsoft", 3400, "Certification exam voucher to support the VESPER platform rollout.", "submitted", -4],
    ["u-zanele", "CBAP", "IIBA", 12500, "Business analysis certification for the consulting practice.", "submitted", -6],
    ["u-tumi", "Executive Leadership Programme", "GIBS Business School", 38000, "Leadership development for engagement managers.", "approved", -35],
  ];
  return rows.map(([userId, programme, provider, amount, justification, status, day], i) => ({
    id: `fr-${i + 1}`,
    userId,
    programme,
    provider,
    amount,
    justification,
    status,
    submittedAt: clock.iso(day),
    decidedAt: status === "approved" ? clock.iso(day + 3) : null,
    ...stamp(clock, -day),
  }));
}

/** Historical snapshots. The current period is always calculated live from records. */
export function seedSnapshots(clock: SeedClock): PerformanceSnapshot[] {
  const weekly = [
    [83.5, 78, 90.5, 86],
    [86, 80.5, 92.5, 88],
    [87, 82, 93.4, 89],
    [89.5, 84, 95, 91],
  ];
  const monthly = [
    [81, 74, 90, 80], [82, 76, 90.5, 81], [84, 77, 91, 82], [85, 79, 91.5, 84], [86, 80, 92, 85], [87, 81, 93, 86],
    [88, 82, 93.5, 87], [88.5, 83, 94, 88], [89.5, 84, 94.5, 89], [90.5, 85, 95, 90], [91, 86, 95.5, 91],
  ];
  const out: PerformanceSnapshot[] = [];
  weekly.forEach(([overall, learning, compliance, development], i) => {
    out.push({ id: `snap-w${i + 1}`, periodStart: clock.iso(-(weekly.length - i) * 7), granularity: "week", overall: overall!, learning: learning!, compliance: compliance!, development: development!, ...stamp(clock, (weekly.length - i) * 7) });
  });
  monthly.forEach(([overall, learning, compliance, development], i) => {
    const d = new Date(clock.now.getFullYear(), clock.now.getMonth() - (monthly.length - i), 1);
    out.push({ id: `snap-m${i + 1}`, periodStart: d.toISOString(), granularity: "month", overall: overall!, learning: learning!, compliance: compliance!, development: development!, ...stamp(clock, (monthly.length - i) * 30) });
  });
  return out;
}

export function seedSavedReports(clock: SeedClock): SavedReport[] {
  const q = quarterLabel(new Date(clock.now.getFullYear(), clock.now.getMonth() - 3, 1));
  const rows: [string, SavedReport["kind"], string, boolean, number | null][] = [
    ["Quarterly Performance Summary", "performance", q, true, -40],
    ["External Learning Progress", "development", q, false, -38],
    ["Compliance Status Report", "compliance", "Last 30 days", false, -30],
    ["Individual Development Report", "development", "Last 12 months", false, -17],
    ["Team Performance Report", "performance", "Last 30 days", false, -19],
    ["Learning & Certification Report", "certification", "Last 12 months", false, -23],
  ];
  return rows.map(([name, kind, period, starred, generated], i) => ({
    id: `rep-${i + 1}`,
    name,
    kind,
    period,
    starred,
    generatedAt: generated === null ? null : clock.iso(generated, 11),
    ...stamp(clock, 60),
  }));
}
