import type { FocusArea, KpiAgreement, KpiAgreementStatus, KpiAttestation, KpiObjective, KpiQuarterlyReview, KpiTemplate, User } from "@/types/domain";
import { createRandom, stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

const TEMPLATE: Pick<KpiObjective, "title" | "description" | "focusArea" | "weight" | "target" | "unit" | "criteria" | "component">[] = [
  { title: "Deliver agreed annual objectives", description: "Complete the business objectives agreed for the year.", focusArea: "Objectives", weight: 25, target: 5, unit: "objectives", criteria: "Number of agreed objectives delivered and signed off by the sponsor." },
  { title: "Milestones delivered on time", description: "Deliver project and operational milestones on schedule.", focusArea: "Delivery & Execution", weight: 20, target: 95, unit: "%", criteria: "Share of milestones closed on or before the committed date in HiVE." },
  { title: "Peer collaboration score", description: "Work effectively across teams.", focusArea: "Collaboration", weight: 20, target: 4.5, unit: "/ 5", criteria: "Average 360° peer feedback score." },
  { title: "Learning hours completed", description: "Grow capability through structured learning.", focusArea: "Capability Growth", weight: 15, target: 24, unit: "hours", criteria: "Learning hours recorded in LOGIC ONE and approved external training." },
  { title: "Client satisfaction (CSAT)", description: "Deliver value clients recognise.", focusArea: "Value & Impact", weight: 20, target: 90, unit: "%", criteria: "Average CSAT across engagements in the period." },
];

export const ACCOUNTABILITY: Pick<KpiObjective, "title" | "description" | "focusArea" | "weight" | "target" | "unit" | "criteria" | "component"> = {
  title: "Work Management & Accountability",
  description: "Plans work, keeps reasonable records, communicates blockers early and owns agreed commitments.",
  focusArea: "Delivery & Execution",
  weight: 10,
  target: 5,
  unit: "/ 5",
  criteria: "Manager judgement of planning, record completeness, progress updates, blocker communication, ownership and evidence quality. Task counts are not a measure; leave, outages and agreed circumstances are taken into account.",
  component: "work-accountability",
};

const JOHN_ACTUALS: Record<FocusArea, number> = { Objectives: 4, "Delivery & Execution": 86, Collaboration: 4.1, "Capability Growth": 21, "Value & Impact": 84 };

const STATUS_BY_USER: Record<string, KpiAgreementStatus> = {
  "u-thabo": "pending-employee",
  "u-kagiso": "amendment-requested",
  "u-sipho": "pending-manager",
  "u-zanele": "draft",
  "u-ruan": "final-assessment",
};

function quarterIndex(d: Date) {
  return Math.floor(d.getMonth() / 3);
}

export function seedKpiTemplates(clock: SeedClock): KpiTemplate[] {
  return [
    { id: "kt-standard", name: "Standard annual agreement", description: "Balanced objectives across the five HIMARK focus areas.", objectives: TEMPLATE, ...stamp(clock, 300) },
    {
      id: "kt-accountability",
      name: "Standard with Work Management & Accountability",
      description: "Standard objectives plus the optional accountability component (manager-assessed, never activity counts).",
      objectives: [...TEMPLATE.map((t, i) => ({ ...t, weight: [20, 20, 15, 15, 20][i]! })), ACCOUNTABILITY],
      ...stamp(clock, 300),
    },
    {
      id: "kt-consulting",
      name: "Consulting delivery",
      description: "For consultants and engagement managers.",
      objectives: [
        { title: "Billable utilisation", description: "Time recorded against client work.", focusArea: "Delivery & Execution", weight: 35, target: 75, unit: "%", criteria: "Utilisation from approved timesheets." },
        { title: "Client satisfaction (CSAT)", description: "Client-rated engagement quality.", focusArea: "Value & Impact", weight: 35, target: 90, unit: "%", criteria: "Average CSAT across engagements." },
        { title: "Proposals contributed", description: "Support business development.", focusArea: "Objectives", weight: 15, target: 4, unit: "proposals", criteria: "Proposals in UNISON where you are a named contributor." },
        { title: "Certification progress", description: "Advance a professional certification.", focusArea: "Capability Growth", weight: 15, target: 100, unit: "%", criteria: "Progress in the agreed external programme." },
      ],
      ...stamp(clock, 300),
    },
  ];
}

export function seedKpiAgreements(clock: SeedClock, users: User[]): KpiAgreement[] {
  const rand = createRandom(99);
  const year = clock.now.getFullYear();
  const start = new Date(year, 0, 1).toISOString();
  const end = new Date(year, 11, 31, 17).toISOString();
  const signedDay = new Date(year, 0, 20, 10).toISOString();
  const currentQuarter = quarterIndex(clock.now);
  const name = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : id;
  };
  const attest = (kind: KpiAttestation["kind"], role: KpiAttestation["role"], userId: string, at: string, version: number): KpiAttestation => ({
    id: `att-${kind}-${role}-${userId}-${at.slice(0, 4)}`,
    kind,
    role,
    userId,
    userName: name(userId),
    intent: kind === "agreement" ? (role === "employee" ? "I have reviewed and accept this KPI agreement." : "I approve this KPI agreement as the employee's manager.") : role === "employee" ? "I acknowledge the final assessment results." : "I confirm the final ratings.",
    agreementVersion: version,
    signedAt: at,
    simulated: true,
  });

  const out: KpiAgreement[] = [];
  for (const user of users) {
    const isJohn = user.id === CURRENT_USER_ID;
    const managerId = user.managerId ?? "u-lerato";
    const status = STATUS_BY_USER[user.id] ?? "active";
    const objectives: KpiObjective[] = TEMPLATE.map((t, i) => {
      const actual = isJohn ? JOHN_ACTUALS[t.focusArea] : Math.round(t.target * (0.78 + rand.next() * 0.3) * 10) / 10;
      const tracked = status === "active" || status === "final-assessment";
      const value = t.unit === "objectives" || t.unit === "hours" ? Math.round(actual) : actual;
      return {
        ...t,
        id: `obj-${user.id}-${i + 1}`,
        actual: tracked ? value : 0,
        progressUpdates: tracked
          ? [{ id: `pu-${user.id}-${i + 1}`, at: clock.iso(-20 - i * 3, 11), by: user.id, value, comment: "Quarter-to-date progress recorded.", evidence: isJohn && i === 1 ? { fileName: "HiVE milestone report.pdf", sizeBytes: 182_000 } : null }]
          : [],
      };
    });
    if (isJohn) {
      // John's agreement includes the optional Work Management & Accountability component.
      [20, 20, 15, 15, 20].forEach((w, i) => (objectives[i]!.weight = w));
      objectives.push({ ...ACCOUNTABILITY, id: `obj-${user.id}-6`, actual: 4, progressUpdates: [] });
    }
    const signed = status === "active" || status === "final-assessment";
    const reviews: KpiQuarterlyReview[] = signed
      ? Array.from({ length: currentQuarter }, (_, q) => ({
          id: `qr-${user.id}-${q + 1}`,
          quarter: `Q${q + 1}` as KpiQuarterlyReview["quarter"],
          reviewerId: managerId,
          reviewedAt: new Date(year, q * 3 + 3, 10, 14).toISOString(),
          feedback: q === currentQuarter - 1 ? "Good momentum. Focus on delivery timelines next quarter." : "On track against the agreed objectives.",
          ratings: objectives.map((o) => ({ objectiveId: o.id, rating: 3 + ((q + o.weight) % 2), comment: "" })),
        }))
      : [];
    const version = status === "amendment-requested" ? 1 : 1;
    const agreement: KpiAgreement = {
      id: `kpa-${user.id}-${year}`,
      title: `${year} KPI Agreement — ${user.jobTitle}`,
      employeeId: user.id,
      managerId,
      cycle: String(year),
      periodStart: start,
      periodEnd: end,
      status,
      version,
      objectives,
      attestations: signed ? [attest("agreement", "employee", user.id, signedDay, 1), attest("agreement", "manager", managerId, new Date(year, 0, 22, 9).toISOString(), 1)] : [],
      amendmentRequests:
        status === "amendment-requested"
          ? [{ id: `am-${user.id}`, requestedBy: user.id, reason: "The CSAT target assumes three client engagements; I am currently assigned to one. Please adjust the weighting.", requestedAt: clock.iso(-3, 15), resolvedAt: null }]
          : [],
      versions: [{ version: 1, createdAt: clock.iso(-(status === "draft" ? 2 : 330)), createdBy: managerId, summary: "Agreement drafted from the standard template.", objectives: objectives.map(({ progressUpdates: _p, ...o }) => o) }],
      quarterlyReviews: reviews,
      finalAssessment:
        status === "final-assessment"
          ? {
              selfRatings: objectives.map((o) => ({ objectiveId: o.id, rating: 4, comment: "Delivered as agreed." })),
              selfComment: "A strong year with the data platform migration delivered early.",
              selfSubmittedAt: clock.iso(-2, 16),
              managerRatings: [],
              managerComment: "",
              overallRating: null,
              managerSubmittedAt: null,
            }
          : null,
      history: [
        { id: `h-${user.id}-1`, at: clock.iso(-330), actorId: managerId, action: "created", note: "Agreement drafted" },
        ...(status !== "draft" ? [{ id: `h-${user.id}-2`, at: clock.iso(-320), actorId: managerId, action: "submitted", note: "Sent to employee for review" }] : []),
        ...(status === "amendment-requested" ? [{ id: `h-${user.id}-3`, at: clock.iso(-3, 15), actorId: user.id, action: "amendment-requested", note: "Employee requested amendments" }] : []),
        ...(status === "pending-manager" ? [{ id: `h-${user.id}-3`, at: clock.iso(-1, 9), actorId: user.id, action: "employee-signed", note: "Employee accepted and acknowledged (demo attestation)" }] : []),
        ...(signed ? [{ id: `h-${user.id}-4`, at: signedDay, actorId: user.id, action: "employee-signed", note: "Employee accepted and acknowledged (demo attestation)" }, { id: `h-${user.id}-5`, at: new Date(year, 0, 22, 9).toISOString(), actorId: managerId, action: "activated", note: "Manager countersigned; agreement active and locked" }] : []),
        ...(status === "final-assessment" ? [{ id: `h-${user.id}-6`, at: clock.iso(-2, 16), actorId: user.id, action: "self-assessment", note: "Self-assessment submitted" }] : []),
      ],
      completedAt: null,
      withdrawnReason: null,
      ...stamp(clock, 5),
    };
    if (status === "pending-manager") agreement.attestations = [attest("agreement", "employee", user.id, clock.iso(-1, 9), 1)];
    out.push(agreement);
  }

  // Completed agreements from the previous cycle (History)
  for (const userId of [CURRENT_USER_ID, "u-naledi", "u-thabo"]) {
    const user = users.find((u) => u.id === userId);
    if (!user) continue;
    const managerId = user.managerId ?? "u-lerato";
    const objectives: KpiObjective[] = TEMPLATE.map((t, i) => ({ ...t, id: `obj-${userId}-p${i + 1}`, actual: t.target * (0.9 + (i % 3) * 0.05), progressUpdates: [] }));
    const ratings = objectives.map((o, i) => ({ objectiveId: o.id, rating: 3 + (i % 3 === 0 ? 1 : 0), comment: "" }));
    const finalAt = new Date(year, 0, 12, 15).toISOString();
    out.push({
      id: `kpa-${userId}-${year - 1}`,
      title: `${year - 1} KPI Agreement — ${user.jobTitle}`,
      employeeId: userId,
      managerId,
      cycle: String(year - 1),
      periodStart: new Date(year - 1, 0, 1).toISOString(),
      periodEnd: new Date(year - 1, 11, 31, 17).toISOString(),
      status: "completed",
      version: 2,
      objectives,
      attestations: [
        attest("agreement", "employee", userId, new Date(year - 1, 0, 18).toISOString(), 2),
        attest("agreement", "manager", managerId, new Date(year - 1, 0, 19).toISOString(), 2),
        attest("final-assessment", "manager", managerId, new Date(year, 0, 10).toISOString(), 2),
        attest("final-assessment", "employee", userId, finalAt, 2),
      ],
      amendmentRequests: [{ id: `am-${userId}-p`, requestedBy: userId, reason: "Adjust learning-hours target to reflect study leave.", requestedAt: new Date(year - 1, 0, 12).toISOString(), resolvedAt: new Date(year - 1, 0, 15).toISOString() }],
      versions: [
        { version: 1, createdAt: new Date(year - 1, 0, 8).toISOString(), createdBy: managerId, summary: "Agreement drafted.", objectives: objectives.map(({ progressUpdates: _p, ...o }) => o) },
        { version: 2, createdAt: new Date(year - 1, 0, 15).toISOString(), createdBy: managerId, summary: "Learning-hours target amended at employee request.", objectives: objectives.map(({ progressUpdates: _p, ...o }) => o) },
      ],
      quarterlyReviews: (["Q1", "Q2", "Q3", "Q4"] as const).map((quarter, q) => ({ id: `qr-${userId}-p${q}`, quarter, reviewerId: managerId, reviewedAt: new Date(year - 1, q * 3 + 3, 10).toISOString(), feedback: "On track.", ratings })),
      finalAssessment: {
        selfRatings: ratings,
        selfComment: "Met or exceeded most objectives.",
        selfSubmittedAt: new Date(year, 0, 5).toISOString(),
        managerRatings: ratings,
        managerComment: "Meets expectations with strong delivery.",
        overallRating: 4,
        managerSubmittedAt: new Date(year, 0, 10).toISOString(),
        disagreement: null,
      },
      history: [
        { id: `hp-${userId}-1`, at: new Date(year - 1, 0, 8).toISOString(), actorId: managerId, action: "created", note: "Agreement drafted" },
        { id: `hp-${userId}-2`, at: new Date(year - 1, 0, 15).toISOString(), actorId: managerId, action: "amended", note: "Version 2 issued after amendment request" },
        { id: `hp-${userId}-3`, at: new Date(year - 1, 0, 19).toISOString(), actorId: managerId, action: "activated", note: "Agreement signed and activated" },
        { id: `hp-${userId}-4`, at: finalAt, actorId: userId, action: "completed", note: "Final assessment acknowledged by both parties" },
      ],
      completedAt: finalAt,
      withdrawnReason: null,
      ...stamp(clock, 300),
    });
  }
  return out;
}
