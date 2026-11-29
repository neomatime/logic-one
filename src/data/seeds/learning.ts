import type {
  Assessment,
  Certification,
  CompetenceRecord,
  Course,
  CourseCompetence,
  CourseLevel,
  LearningAssignment,
  LearningCollection,
  LearningProgress,
  Lesson,
  Module,
  Question,
  TrainingSession,
} from "@/types/domain";
import { addMonths } from "@/features/learning/services/competence";
import { createRandom, stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

type CourseSpec = {
  id: string;
  title: string;
  collection: LearningCollection;
  level: CourseLevel;
  summary: string;
  modules: string[];
  tags?: string[];
  questions?: Omit<Question, "id">[];
};

export const COURSE_SPECS: CourseSpec[] = [
  /* Products */
  {
    id: "c-hive",
    title: "HiVE Delivery Essentials",
    collection: "products",
    level: "Foundation",
    summary: "Projects, delivery and client operations in HiVE.",
    modules: ["Introducing HiVE", "Projects and Workstreams", "Planning Delivery", "Resourcing", "Risks and Issues", "Client Reporting", "Closing Projects", "HiVE Best Practice"],
    tags: ["HiVE", "Delivery"],
  },
  {
    id: "c-unison",
    title: "UNISON Fundamentals",
    collection: "products",
    level: "Foundation",
    summary: "Client management, commercials and onboarding in UNISON.",
    modules: ["Getting Started with UNISON", "Client Records", "Managing Opportunities", "Commercials and Onboarding"],
    tags: ["UNISON", "Clients"],
    questions: [
      { prompt: "Where is a new client opportunity first captured?", options: ["In the UNISON opportunity pipeline", "In a shared spreadsheet", "In the HiVE project plan", "In an email thread"], correctIndex: 0, explanation: "Opportunities are captured in UNISON so commercial history stays in one place." },
      { prompt: "What must be completed before a client is moved to onboarding?", options: ["A signed commercial agreement", "A project closure report", "A performance review", "A risk incident"], correctIndex: 0 },
      { prompt: "Which UNISON view shows the overall status of a client relationship?", options: ["The client record dashboard", "Recycle Bin", "Training Calendar", "Policy Register"], correctIndex: 0 },
    ],
  },
  {
    id: "c-trace",
    title: "TRACE Assessments & Insights",
    collection: "products",
    level: "Intermediate",
    summary: "Assessments, audits and insights with TRACE.",
    modules: ["TRACE Overview", "Designing Assessments", "Running Audits", "Analysing Findings", "Sharing Insights"],
    tags: ["TRACE"],
  },
  {
    id: "c-vesper",
    title: "VESPER Operations & Field Workflows",
    collection: "products",
    level: "Intermediate",
    summary: "Mining operations, field workflows and reporting.",
    modules: ["VESPER Overview", "Site Configuration", "Field Data Capture", "Shift Handover", "Safety Observations", "Production Reporting", "Equipment Tracking", "Exception Management", "Dashboards", "Administration"],
    tags: ["VESPER", "Mining"],
  },
  {
    id: "c-logic-one",
    title: "LOGIC ONE Fundamentals",
    collection: "products",
    level: "Foundation",
    summary: "An introduction to the platform, key features and ways of working.",
    modules: ["Navigating LOGIC ONE", "Documents and Knowledge", "Learning, Compliance and Performance"],
    tags: ["LOGIC ONE", "Platform"],
    questions: [
      { prompt: "Where do you acknowledge a newly assigned policy?", options: ["Compliance > Policies & Controls", "Documents > Recycle Bin", "Settings > Integrations", "Performance > Reports"], correctIndex: 0 },
      { prompt: "What happens when you delete a document?", options: ["It moves to the Recycle Bin and can be restored", "It is removed immediately and permanently", "It is emailed to its owner", "It becomes a template"], correctIndex: 0 },
      { prompt: "Which module records external qualifications such as an MBA?", options: ["Performance > Individual Development", "Learning > Training Calendar", "Documents > Templates", "Compliance > Incidents"], correctIndex: 0 },
    ],
  },
  /* Commercial offerings */
  {
    id: "c-signature",
    title: "Signature Partner Retainer",
    collection: "commercial",
    level: "Intermediate",
    summary: "Scope, delivery, governance and value realisation.",
    modules: ["Retainer Model", "Scope and Governance", "Delivery Cadence", "Value Realisation"],
  },
  {
    id: "c-growth",
    title: "Growth Partner Retainer",
    collection: "commercial",
    level: "Intermediate",
    summary: "Delivery, collaboration and scaling value.",
    modules: ["Growth Retainer Model", "Collaboration Rhythm", "Scaling Value", "Measuring Outcomes"],
  },
  {
    id: "c-private",
    title: "Private Partner Retainer",
    collection: "commercial",
    level: "Foundation",
    summary: "Focused support and outcomes.",
    modules: ["Private Retainer Model", "Engagement Boundaries", "Outcome Tracking"],
  },
  {
    id: "c-reserve",
    title: "HIMARK Reserve",
    collection: "commercial",
    level: "Advanced",
    summary: "Strategic advisory and priority access.",
    modules: ["Reserve Proposition", "Advisory Engagements", "Priority Access Protocols"],
  },
  {
    id: "c-project-services",
    title: "Project Services",
    collection: "commercial",
    level: "Foundation",
    summary: "Fixed-scope projects, pricing and delivery commitments.",
    modules: ["Project Services Model", "Scoping and Pricing", "Change Control", "Handover"],
  },
  /* Services */
  { id: "c-svc-opex", title: "Operational Improvement", collection: "services", level: "Intermediate", summary: "Diagnose and improve operational performance.", modules: ["Diagnostic Approach", "Lean Fundamentals", "Root-Cause Analysis", "Sustaining Improvements", "Case Studies"] },
  { id: "c-svc-people", title: "People & Organisation", collection: "services", level: "Intermediate", summary: "Organisation design, capability and change.", modules: ["Organisation Design", "Capability Frameworks", "Change Management", "Measuring Adoption"] },
  { id: "c-svc-process", title: "Process & Operating Model", collection: "services", level: "Advanced", summary: "Process architecture and target operating models.", modules: ["Process Architecture", "Operating Model Design", "Governance Structures", "Transition Planning"] },
  { id: "c-svc-tech", title: "Technology Adoption", collection: "services", level: "Intermediate", summary: "Select, implement and embed technology.", modules: ["Technology Strategy", "Vendor Selection", "Implementation Support", "Adoption and Training"] },
  { id: "c-svc-digital", title: "Digital Presence & Experience", collection: "services", level: "Foundation", summary: "Digital channels, content and customer experience.", modules: ["Digital Presence Audit", "Experience Design", "Content Strategy", "Analytics", "Optimisation"] },
  { id: "c-svc-media", title: "Multimedia & Communications", collection: "services", level: "Foundation", summary: "Video, design and stakeholder communications.", modules: ["Communication Planning", "Visual Storytelling", "Video Production", "Measuring Reach"] },
  { id: "c-services-overview", title: "Understanding HIMARK's Services", collection: "services", level: "Foundation", summary: "How HIMARK's consulting and creative services fit together.", modules: ["Our Service Lines", "How We Engage", "Choosing the Right Service"] },
  /* Foundations */
  {
    id: "c-working",
    title: "Working at HIMARK",
    collection: "foundations",
    level: "Foundation",
    summary: "Our ways of working, culture and standards.",
    modules: ["Our Story", "Ways of Working", "Tools and Systems"],
  },
  {
    id: "c-governance",
    title: "Governance & Compliance Essentials",
    collection: "foundations",
    level: "Foundation",
    summary: "Key policies, regulatory requirements and your responsibilities.",
    modules: ["Why Compliance Matters", "Policies and Declarations", "Conflicts of Interest", "Reporting Concerns", "Regulatory Landscape"],
    questions: [
      { prompt: "What is the difference between a policy acknowledgement and a declaration?", options: ["An acknowledgement confirms you read a policy; a declaration confirms your compliance and discloses exceptions", "They are the same thing", "A declaration is only for managers", "An acknowledgement is optional"], correctIndex: 0 },
      { prompt: "When is your annual compliance declaration due?", options: ["On your employment anniversary", "On 1 January every year", "Only when requested by a client", "Never"], correctIndex: 0 },
      { prompt: "A supplier offers you an expensive gift. What should you do?", options: ["Disclose it under the Gifts and Hospitality Policy", "Accept it quietly", "Share it with the team", "Ignore the policy because it is a gift"], correctIndex: 0 },
    ],
  },
  {
    id: "c-infosec",
    title: "Information Security Awareness",
    collection: "foundations",
    level: "Foundation",
    summary: "Essential practices to protect company information and data.",
    modules: ["Protecting Information", "Passwords and MFA", "Phishing", "Handling Personal Data (POPIA)"],
    questions: [
      { prompt: "You receive an unexpected email asking you to reset your password via a link. What should you do?", options: ["Report it as suspected phishing", "Click the link quickly", "Forward it to colleagues", "Reply with your password"], correctIndex: 0 },
      { prompt: "Which is the strongest protection for your LOGIC ONE account?", options: ["Multi-factor authentication", "A short password", "Sharing your login", "Writing your password down"], correctIndex: 0 },
      { prompt: "Personal information of clients should be…", options: ["Processed only for its agreed purpose", "Shared freely internally", "Stored on personal devices", "Published for transparency"], correctIndex: 0 },
    ],
  },
  { id: "c-cyber", title: "Cybersecurity Essentials", collection: "foundations", level: "Foundation", summary: "Annual cybersecurity training required for all employees.", modules: ["Threat Landscape", "Secure Devices", "Incident Reporting"] },
  { id: "c-values", title: "Company Values", collection: "foundations", level: "Foundation", summary: "The values that guide how we work with each other and clients.", modules: ["Our Values", "Values in Practice"] },
  { id: "c-industry", title: "Industry Knowledge: Mining & Resources", collection: "foundations", level: "Intermediate", summary: "Context on the industries HIMARK serves.", modules: ["Mining Value Chain", "Regulatory Environment", "Industry Trends"] },
  { id: "c-client-standards", title: "Client Engagement Standards", collection: "foundations", level: "Foundation", summary: "Standards for professional, consistent client engagement.", modules: ["Engagement Principles", "Communication Standards", "Quality Assurance"] },
  { id: "c-hse", title: "Health & Safety at Work", collection: "foundations", level: "Foundation", summary: "Workplace safety standards, risk awareness and incident reporting.", modules: ["Safety Responsibilities", "Hazard Identification", "Incident Reporting"] },
];

function lessonContent(course: CourseSpec, moduleTitle: string, kind: "video" | "reading") {
  if (kind === "video") {
    return `This session introduces ${moduleTitle.toLowerCase()} within ${course.title}. ${course.summary} Watch the walkthrough, then complete the reading to reinforce the key points.`;
  }
  return [
    `## ${moduleTitle}`,
    `${course.summary} This reading summarises what you need to know about ${moduleTitle.toLowerCase()}.`,
    `### Key points`,
    `- Understand the purpose of ${moduleTitle.toLowerCase()} and where it fits in day-to-day work.`,
    `- Follow the approved HIMARK process and record decisions in the relevant LOGIC ONE module.`,
    `- Escalate questions or exceptions to your manager or the content owner.`,
    `### Apply it`,
    `Identify one piece of current work where ${moduleTitle.toLowerCase()} applies and discuss it in your next team check-in.`,
  ].join("\n");
}

function buildModules(course: CourseSpec): Module[] {
  return course.modules.map((title, m) => {
    const lessons: Lesson[] = [
      { id: `${course.id}-m${m + 1}-l1`, title: `${title}: Walkthrough`, type: "video", durationMinutes: 6 + ((m * 3) % 7), content: lessonContent(course, title, "video"), status: "published" },
      { id: `${course.id}-m${m + 1}-l2`, title: `${title}: Key Concepts`, type: "reading", durationMinutes: 5 + ((m * 2) % 6), content: lessonContent(course, title, "reading"), status: "published" },
    ];
    return { id: `${course.id}-m${m + 1}`, title: `Module ${m + 1}: ${title}`, lessons };
  });
}

function genericQuestions(course: CourseSpec, all: CourseSpec[]): Omit<Question, "id">[] {
  const others = all.filter((c) => c.id !== course.id).flatMap((c) => c.modules);
  return course.modules.slice(0, 3).map((moduleTitle, i) => {
    const distractors = [others[(i * 7 + 3) % others.length], others[(i * 11 + 5) % others.length], others[(i * 13 + 9) % others.length]] as string[];
    const correctIndex = i % 4;
    const options = [...distractors];
    options.splice(correctIndex, 0, moduleTitle);
    return {
      prompt: `Which of these topics is covered in ${course.title}?`,
      options,
      correctIndex,
      explanation: `"${moduleTitle}" is a module in ${course.title}.`,
    };
  });
}

/** Module quiz questions, generated like genericQuestions but about one module and drawn from its reading. */
function moduleQuestions(course: CourseSpec, m: number, all: CourseSpec[]): Omit<Question, "id">[] {
  const moduleTitle = course.modules[m] as string;
  const others = all.filter((c) => c.id !== course.id).flatMap((c) => c.modules);
  const distractors = [others[(m * 7 + 3) % others.length], others[(m * 11 + 5) % others.length], others[(m * 13 + 9) % others.length]] as string[];
  const correctIndex = m % 4;
  const options = [...distractors];
  options.splice(correctIndex, 0, moduleTitle);
  return [
    {
      prompt: `Which topic does Module ${m + 1} of ${course.title} cover?`,
      options,
      correctIndex,
      explanation: `Module ${m + 1} covers "${moduleTitle}".`,
    },
    {
      prompt: `You hit a question or exception about ${moduleTitle.toLowerCase()}. What should you do?`,
      options: ["Escalate it to your manager or the content owner", "Work around the approved process", "Ignore it until the next review", "Record it outside LOGIC ONE"],
      correctIndex: 0,
      explanation: "Questions and exceptions go to your manager or the content owner.",
    },
  ];
}

/** Seeded courses carry over the pass mark of 70 they had before competence existed. */
const SEEDED_COMPETENCE: CourseCompetence = { required: true, passMark: 70, maxAttempts: 3, validityMonths: 12 };

/** Courses seeded with a quiz at the end of every module. */
const MODULE_QUIZ_COURSES = new Set(["c-logic-one"]);

export function seedCourses(clock: SeedClock): Course[] {
  return COURSE_SPECS.map((spec, index) => ({
    id: spec.id,
    title: spec.title,
    summary: spec.summary,
    collection: spec.collection,
    level: spec.level,
    status: "published",
    coverSeed: index * 37 + 11,
    modules: buildModules(spec),
    ownerId: "u-megan",
    tags: spec.tags ?? [],
    competence: { ...SEEDED_COMPETENCE },
    finalTestId: `a-${spec.id}`,
    ...stamp(clock, 180 - index),
  }));
}

export function seedAssessments(clock: SeedClock): Assessment[] {
  const finals: Assessment[] = COURSE_SPECS.map((spec) => ({
    id: `a-${spec.id}`,
    courseId: spec.id,
    kind: "final",
    moduleId: null,
    title: `${spec.title} - Final Test`,
    passMark: SEEDED_COMPETENCE.passMark,
    maxAttempts: SEEDED_COMPETENCE.maxAttempts,
    status: "published",
    questions: (spec.questions ?? genericQuestions(spec, COURSE_SPECS)).map((q, i) => ({ ...q, id: `q-${spec.id}-${i + 1}` })),
    ...stamp(clock, 170),
  }));
  const quizzes: Assessment[] = COURSE_SPECS.filter((spec) => MODULE_QUIZ_COURSES.has(spec.id)).flatMap((spec) =>
    spec.modules.map((title, m): Assessment => ({
      id: `mq-${spec.id}-m${m + 1}`,
      courseId: spec.id,
      kind: "module",
      moduleId: `${spec.id}-m${m + 1}`,
      title: `Module ${m + 1} Quiz: ${title}`,
      passMark: 70,
      maxAttempts: 3,
      status: "published",
      questions: moduleQuestions(spec, m, COURSE_SPECS).map((q, i) => ({ ...q, id: `q-mq-${spec.id}-m${m + 1}-${i + 1}` })),
      ...stamp(clock, 170),
    })),
  );
  return [...finals, ...quizzes];
}

function lessonIds(spec: CourseSpec) {
  return spec.modules.flatMap((_, m) => [`${spec.id}-m${m + 1}-l1`, `${spec.id}-m${m + 1}-l2`]);
}

/** John's assigned learning: [courseId, completed lessons, passed final test?, dueInDays, required] */
const JOHN_LEARNING: [string, number, boolean, number | null, boolean][] = [
  ["c-logic-one", 5, false, 12, true],
  ["c-infosec", 8, true, null, true],
  ["c-governance", 4, false, 20, true],
  ["c-hse", 0, false, 30, true],
  ["c-unison", 5, false, null, false],
  ["c-hive", 0, false, null, false],
  ["c-services-overview", 0, false, null, false],
  ["c-cyber", 0, false, 5, true],
];

export function seedLearningRecords(clock: SeedClock, userIds: string[]) {
  const assignments: LearningAssignment[] = [];
  const progress: LearningProgress[] = [];
  const competenceRecords: CompetenceRecord[] = [];
  const specById = new Map(COURSE_SPECS.map((s) => [s.id, s]));
  const rand = createRandom(42);

  const addRecord = (userId: string, courseId: string, completedCount: number, passed: boolean, due: number | null, required: boolean, activityDaysAgo: number) => {
    const spec = specById.get(courseId);
    if (!spec) return;
    assignments.push({
      id: `la-${userId}-${courseId}`,
      courseId,
      userId,
      assignedBy: userId === CURRENT_USER_ID ? "u-megan" : CURRENT_USER_ID,
      dueDate: due === null ? null : clock.iso(due, 17),
      required,
      ...stamp(clock, 50),
    });
    const ids = lessonIds(spec).slice(0, completedCount);
    const allLessons = lessonIds(spec);
    const fullyDone = passed && completedCount >= allLessons.length;
    if (ids.length === 0) return;
    progress.push({
      id: `lp-${userId}-${courseId}`,
      courseId,
      userId,
      completedLessonIds: ids,
      attempts: fullyDone
        ? [{ id: `att-${userId}-${courseId}`, assessmentId: `a-${courseId}`, submittedAt: clock.iso(-activityDaysAgo), score: 100, passed: true, answers: [] }]
        : [],
      startedAt: clock.iso(-activityDaysAgo - 14),
      completedAt: fullyDone ? clock.iso(-activityDaysAgo) : null,
      lastActivityAt: clock.iso(-activityDaysAgo, 9 + (activityDaysAgo % 8)),
      ...stamp(clock, activityDaysAgo),
    });
    if (fullyDone) {
      const awardedAt = clock.iso(-activityDaysAgo);
      competenceRecords.push({
        id: `cr-${userId}-${courseId}`,
        userId,
        courseId,
        status: "competent",
        awardedAt,
        expiresAt: addMonths(awardedAt, 12),
        score: 100,
        attemptsAllowed: SEEDED_COMPETENCE.maxAttempts,
        attemptsUsed: 1,
        history: [{ at: awardedAt, type: "awarded", by: null, detail: "Passed the final test with 100%" }],
        ...stamp(clock, activityDaysAgo),
      });
    }
  };

  JOHN_LEARNING.forEach(([courseId, done, passed, due, required], i) => addRecord(CURRENT_USER_ID, courseId, done, passed, due, required, courseId === "c-unison" ? 0 : i + 1));

  const pool = ["c-logic-one", "c-infosec", "c-governance", "c-hse", "c-cyber", "c-working", "c-unison", "c-hive", "c-vesper", "c-trace", "c-client-standards", "c-values"];
  for (const userId of userIds.filter((u) => u !== CURRENT_USER_ID)) {
    const count = rand.int(4, 6);
    const chosen = new Set<string>(["c-infosec", "c-cyber"]);
    while (chosen.size < count) chosen.add(rand.pick(pool));
    for (const courseId of chosen) {
      const spec = specById.get(courseId);
      if (!spec) continue;
      const total = lessonIds(spec).length;
      const roll = rand.next();
      const completed = roll > 0.42 ? total : roll > 0.12 ? rand.int(1, total - 1) : 0;
      addRecord(userId, courseId, completed, completed === total, courseId === "c-cyber" ? rand.int(-3, 20) : rand.int(5, 45), courseId === "c-cyber" || courseId === "c-infosec", rand.int(0, 40));
    }
  }
  return { assignments, progress, competenceRecords };
}

export function seedTrainingSessions(clock: SeedClock): TrainingSession[] {
  const sessions: [string, string | undefined, number, number, number, string, string, TrainingSession["category"]][] = [
    ["LOGIC ONE: Advanced Usage", "c-logic-one", 3, 10, 60, "Microsoft Teams", "Megan Fourie", "Learning"],
    ["VESPER: Operations & Field Workflows", "c-vesper", 5, 10, 60, "Johannesburg Office, Boardroom 2", "Palesa Mahlangu", "Learning"],
    ["Compliance Refresher", "c-governance", 7, 14, 60, "Microsoft Teams", "Ayesha Patel", "Compliance"],
    ["Cybersecurity Briefing", "c-cyber", 9, 11, 45, "Microsoft Teams", "Pieter van Wyk", "Compliance"],
    ["UNISON Pipeline Clinic", "c-unison", 12, 15, 90, "Pretoria Office, Room 4", "Tumi Sithole", "Learning"],
    ["Site Safety Induction", "c-hse", 16, 8, 120, "Rustenburg Site Office", "Palesa Mahlangu", "Compliance"],
    ["Writing Effective Development Plans", undefined, 20, 13, 60, "Microsoft Teams", "Lerato Dlamini", "Performance"],
    ["HiVE Delivery Kick-off", "c-hive", -6, 10, 60, "Microsoft Teams", "Sipho Ndlovu", "Learning"],
  ];
  return sessions.map(([title, courseId, day, hour, minutes, location, facilitator, category], i) => {
    const startsAt = clock.iso(day, hour);
    const endsAt = new Date(new Date(startsAt).getTime() + minutes * 60_000).toISOString();
    return {
      id: `ts-${i + 1}`,
      title,
      courseId,
      startsAt,
      endsAt,
      location,
      facilitator,
      capacity: 20 + (i % 3) * 10,
      registeredUserIds: i < 3 || i === 7 ? [CURRENT_USER_ID, "u-naledi", "u-sipho"] : ["u-naledi", "u-zanele"],
      category,
      ...stamp(clock, 30),
    };
  });
}

export function seedCertifications(clock: SeedClock): Certification[] {
  const rows: [string, string, string, number, number | null, Certification["source"], string?][] = [
    [CURRENT_USER_ID, "Information Security Awareness", "HIMARK Learning", -30, 335, "internal", "c-infosec"],
    [CURRENT_USER_ID, "First Aid Level 1", "St John Ambulance", -340, 25, "external"],
    [CURRENT_USER_ID, "POPIA Compliance Practitioner", "Information Regulator Training Partner", -200, 530, "external"],
    [CURRENT_USER_ID, "PRINCE2 Foundation", "AXELOS", -900, null, "external"],
    ["u-naledi", "Lean Six Sigma Green Belt", "IASSC", -120, null, "external"],
    ["u-thabo", "AWS Certified Developer", "Amazon Web Services", -300, 795, "external"],
    ["u-ayesha", "Certified Compliance Professional", "Compliance Institute Southern Africa", -500, 230, "external"],
  ];
  return rows.map(([userId, name, issuer, issued, expires, source, courseId], i) => ({
    id: `cert-${i + 1}`,
    userId,
    name,
    issuer,
    issuedAt: clock.iso(issued),
    expiresAt: expires === null ? null : clock.iso(expires),
    credentialId: `HM-${(4821 + i * 137).toString(16).toUpperCase()}`,
    source,
    courseId,
    ...stamp(clock, -issued),
  }));
}
