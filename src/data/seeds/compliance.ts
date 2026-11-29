import type {
  Acknowledgement,
  ComplianceAssessment,
  ComplianceDomain,
  ComplianceEvent,
  ComplianceObligation,
  Declaration,
  Incident,
  LearningProgress,
  Policy,
  User,
} from "@/types/domain";
import { nextAnniversary, previousAnniversary, declarationCycleLabel } from "@/lib/dates";
import { createRandom, stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

type PolicySpec = [id: string, code: string, title: string, domain: ComplianceDomain, team: string, versions: string[], requiresAck: boolean, status: Policy["status"], lastPublishedDaysAgo: number, documentId?: string];

const POLICIES: PolicySpec[] = [
  ["pol-coc", "POL-001", "HIMARK Code of Conduct", "Internal Governance", "Compliance", ["1.0", "2.0", "2.1"], true, "active", 15, "doc-1"],
  ["pol-infosec", "POL-002", "Information Security Policy", "Information Security", "IT", ["2.0", "3.0"], true, "active", 2, "doc-2"],
  ["pol-aup", "POL-003", "Acceptable Use Policy", "Information Security", "IT", ["1.0"], true, "active", 120, "doc-9"],
  ["pol-popia", "POL-004", "Data Privacy Policy (POPIA)", "Regulatory", "Compliance", ["1.0", "1.1"], true, "active", 90, "doc-12"],
  ["pol-hse", "POL-005", "Health, Safety & Environment Policy", "Health, Safety & Environment", "Operations", ["3.0", "3.1"], true, "active", 60, "doc-3"],
  ["pol-abc", "POL-006", "Anti-Bribery and Corruption Policy", "Regulatory", "Compliance", ["1.0"], true, "active", 200, "doc-10"],
  ["pol-gifts", "POL-007", "Gifts and Hospitality Policy", "Internal Governance", "Compliance", ["1.0"], true, "active", 210, "doc-11"],
  ["pol-change", "SOP-014", "Change Management SOP", "Operational Controls", "IT", ["1.0", "1.2"], false, "active", 6, "doc-5"],
  ["pol-incident", "SOP-021", "Incident Reporting SOP", "Operational Controls", "Operations", ["2.0"], false, "active", 4, "doc-4"],
  ["pol-ai", "POL-010", "Responsible AI Usage Policy", "Information Security", "IT", ["0.1"], true, "draft", 1],
];

const POLICY_BODY: Record<string, string> = {
  "pol-coc": "This Code of Conduct sets out how everyone at HIMARK is expected to behave: acting with integrity, treating colleagues and clients with respect, avoiding conflicts of interest and protecting company information. Breaches must be reported through the Incident Reporting SOP.",
  "pol-infosec": "This policy defines how HIMARK protects information assets. Version 3.0 introduces mandatory multi-factor authentication for all systems, a classification scheme for client data, and updated incident escalation timelines. All employees must acknowledge this version.",
  "pol-aup": "Company devices, accounts and networks may only be used for legitimate business purposes. Users must not install unapproved software, share credentials or store company data on personal devices.",
  "pol-popia": "HIMARK processes personal information lawfully and only for agreed purposes, in line with the Protection of Personal Information Act. This policy sets out roles, data subject rights and breach notification duties.",
  "pol-hse": "HIMARK is committed to zero harm. Everyone on site must complete induction, wear required PPE, report hazards and near-misses immediately and stop work that is unsafe.",
  "pol-abc": "HIMARK does not tolerate bribery or corruption in any form. Facilitation payments are prohibited. Any request for an improper payment must be reported to the Compliance Lead.",
  "pol-gifts": "Gifts and hospitality above R1,000 must be disclosed in the annual declaration and approved by your manager. Cash gifts may never be accepted.",
  "pol-change": "All production changes require a change request, peer review and an approved rollback plan before implementation.",
  "pol-incident": "Incidents must be logged within 24 hours. The incident owner investigates, records root causes and tracks corrective actions to closure.",
  "pol-ai": "Draft policy describing approved uses of generative AI tools, data handling restrictions and review requirements. Not yet published.",
};

export function seedPolicies(clock: SeedClock): Policy[] {
  return POLICIES.map(([id, code, title, domain, ownerTeam, versions, requiresAcknowledgement, status, lastDays, documentId]) => ({
    id,
    code,
    title,
    domain,
    ownerTeam,
    status,
    requiresAcknowledgement,
    reviewDate: clock.iso(365 - lastDays),
    documentId,
    versions: versions.map((version, i) => ({
      id: `${id}-v${version}`,
      version,
      publishedAt: clock.iso(-(lastDays + (versions.length - 1 - i) * 240)),
      summary: i === versions.length - 1 ? (i === 0 ? "Initial publication." : "Annual review with updated requirements.") : "Superseded version.",
      body: POLICY_BODY[id] ?? "",
    })),
    ...stamp(clock, lastDays),
  }));
}

export function seedComplianceRecords(clock: SeedClock, users: User[], policies: Policy[], progress: LearningProgress[]) {
  const rand = createRandom(7);
  const acknowledgements: Acknowledgement[] = [];
  const declarations: Declaration[] = [];
  const obligations: ComplianceObligation[] = [];
  const today = clock.now;
  const activePolicies = policies.filter((p) => p.status === "active" && p.requiresAcknowledgement);

  let o = 0;
  const addObligation = (input: Omit<ComplianceObligation, "id" | "createdAt" | "updatedAt">) => {
    o += 1;
    obligations.push({ id: `obl-${o}`, ...input, ...stamp(clock, 20) });
  };

  for (const user of users) {
    const isJohn = user.id === CURRENT_USER_ID;

    /* Policy acknowledgements */
    for (const policy of activePolicies) {
      const latest = policy.versions[policy.versions.length - 1];
      const previous = policy.versions[policy.versions.length - 2];
      if (!latest) continue;
      const isNewInfosec = policy.id === "pol-infosec";
      const acknowledgedLatest = isNewInfosec ? !isJohn && rand.chance(0.45) : isJohn || rand.chance(0.94);
      const versionToAck = acknowledgedLatest ? latest : previous;
      if (versionToAck) {
        acknowledgements.push({
          id: `ack-${user.id}-${versionToAck.id}`,
          policyId: policy.id,
          policyVersionId: versionToAck.id,
          userId: user.id,
          acknowledgedAt: clock.iso(acknowledgedLatest ? -rand.int(0, 1) : -200),
          statement: "I confirm that I have read, understood and will comply with this policy.",
          ...stamp(clock, 10),
        });
      }
      if (isNewInfosec || policy.id === "pol-coc") {
        const done = acknowledgedLatest;
        addObligation({
          title: `Acknowledge ${policy.title} v${latest.version}`,
          description: `Read version ${latest.version} of the ${policy.title} and confirm your acknowledgement.`,
          kind: "policy-acknowledgement",
          domain: policy.domain,
          assigneeId: user.id,
          assignedBy: "u-ayesha",
          dueDate: isNewInfosec ? clock.iso(0, 17) : clock.iso(-5, 17),
          status: done ? "completed" : "open",
          linkedPolicyId: policy.id,
          completedAt: done ? clock.iso(-rand.int(0, 1)) : null,
        });
      }
    }

    /* Annual declarations follow the employment anniversary */
    const start = new Date(user.employmentStartDate);
    const prevDue = previousAnniversary(start, today);
    const nextDue = nextAnniversary(start, today);
    const daysToNext = Math.round((nextDue.getTime() - today.getTime()) / 86_400_000);
    const daysSincePrev = Math.round((today.getTime() - prevDue.getTime()) / 86_400_000);
    const overduePrev = user.id === "u-palesa";

    declarations.push({
      id: `dec-${user.id}-${prevDue.getFullYear()}`,
      userId: user.id,
      kind: "annual-compliance",
      cycleLabel: declarationCycleLabel(prevDue),
      dueDate: prevDue.toISOString(),
      submittedAt: overduePrev ? null : new Date(prevDue.getTime() - 3 * 86_400_000).toISOString(),
      statements: overduePrev ? [] : DECLARATION_STATEMENTS.map((text, i) => ({ id: `s${i + 1}`, text, answer: "confirm" as const })),
      ...stamp(clock, daysSincePrev + 30),
    });
    if (overduePrev) {
      addObligation({
        title: "Annual Compliance Declaration",
        description: "Confirm your compliance with HIMARK policies and disclose any conflicts, gifts or exceptions.",
        kind: "declaration",
        domain: "Internal Governance",
        assigneeId: user.id,
        assignedBy: "u-ayesha",
        dueDate: prevDue.toISOString(),
        status: "open",
        linkedDeclarationId: `dec-${user.id}-${prevDue.getFullYear()}`,
      });
    }
    if (daysToNext <= 30) {
      const id = `dec-${user.id}-${nextDue.getFullYear()}`;
      declarations.push({
        id,
        userId: user.id,
        kind: "annual-compliance",
        cycleLabel: declarationCycleLabel(nextDue),
        dueDate: nextDue.toISOString(),
        submittedAt: null,
        statements: [],
        ...stamp(clock, 2),
      });
      addObligation({
        title: "Annual Compliance Declaration",
        description: "Confirm your compliance with HIMARK policies and disclose any conflicts, gifts or exceptions. Due on your employment anniversary.",
        kind: "declaration",
        domain: "Internal Governance",
        assigneeId: user.id,
        assignedBy: "u-ayesha",
        dueDate: nextDue.toISOString(),
        status: "open",
        linkedDeclarationId: id,
      });
    }

    /* Mandatory cybersecurity training */
    const cyber = progress.find((p) => p.userId === user.id && p.courseId === "c-cyber");
    addObligation({
      title: "Complete Cybersecurity Essentials",
      description: "Annual cybersecurity training required for all employees.",
      kind: "training",
      domain: "Information Security",
      assigneeId: user.id,
      assignedBy: "u-pieter",
      dueDate: isJohn ? clock.iso(5, 17) : clock.iso(rand.int(-2, 20), 17),
      status: cyber?.completedAt ? "completed" : cyber ? "in-progress" : "open",
      linkedCourseId: "c-cyber",
      completedAt: cyber?.completedAt ?? null,
    });
  }

  /* Operational compliance tasks */
  const tasks: [string, string, ComplianceDomain, string, number, ComplianceObligation["status"]][] = [
    ["Complete Q4 Compliance Assessment", "Complete the internal Q4 compliance self-assessment for Operations.", "Regulatory", CURRENT_USER_ID, 3, "open"],
    ["Update Risk Register", "Review operational risks, update ratings and record new mitigations.", "Operational Controls", CURRENT_USER_ID, 5, "open"],
    ["Submit HSE Monthly Report", "Submit the monthly health, safety and environment report.", "Health, Safety & Environment", CURRENT_USER_ID, -1, "completed"],
    ["Close corrective actions from Q3 audit", "Confirm closure evidence for the three Q3 audit findings.", "Operational Controls", "u-ayesha", 9, "in-progress"],
    ["Review access rights for finance systems", "Quarterly user access review for finance applications.", "Information Security", "u-pieter", 6, "open"],
    ["Update POPIA processing register", "Record new processing activities for client onboarding.", "Regulatory", "u-ayesha", 14, "open"],
    ["Site safety walk-through", "Complete and document the monthly site safety walk-through.", "Health, Safety & Environment", "u-palesa", -3, "open"],
    ["Board pack compliance section", "Prepare the compliance section of the quarterly board pack.", "Internal Governance", "u-ayesha", -10, "completed"],
  ];
  for (const [title, description, domain, assigneeId, due, status] of tasks) {
    addObligation({ title, description, kind: "task", domain, assigneeId, assignedBy: "u-ayesha", dueDate: clock.iso(due, 17), status, completedAt: status === "completed" ? clock.iso(Math.min(due, 0) - 1) : null });
  }

  return { acknowledgements, declarations, obligations };
}

export const DECLARATION_STATEMENTS = [
  "I have complied with the HIMARK Code of Conduct during the past year.",
  "I have no undisclosed conflicts of interest with clients, suppliers or competitors.",
  "I have disclosed all gifts and hospitality above R1,000 that I received or offered.",
  "I have not shared confidential company or client information without authorisation.",
];

export function seedComplianceAssessments(clock: SeedClock): ComplianceAssessment[] {
  const rows: [string, ComplianceDomain, ComplianceAssessment["type"], number, string, ComplianceAssessment["status"], number | null, number][] = [
    ["Q4 Compliance Assessment", "Regulatory", "Internal", 5, CURRENT_USER_ID, "scheduled", null, 0],
    ["HSE Compliance Check", "Health, Safety & Environment", "Internal", 14, "u-palesa", "scheduled", null, 0],
    ["Information Security Controls Review", "Information Security", "Self-assessment", 21, "u-pieter", "scheduled", null, 0],
    ["POPIA Readiness Review", "Regulatory", "External", 35, "u-ayesha", "scheduled", null, 0],
    ["Supplier Due Diligence Sample", "Operational Controls", "Internal", 48, "u-ayesha", "scheduled", null, 0],
    ["Governance Framework Review", "Internal Governance", "External", 63, "u-ayesha", "scheduled", null, 0],
    ["Q3 Compliance Assessment", "Regulatory", "Internal", -62, CURRENT_USER_ID, "completed", 94, 3],
    ["ISO 27001 Gap Assessment", "Information Security", "External", -110, "u-pieter", "completed", 88, 6],
    ["HSE Annual Audit", "Health, Safety & Environment", "External", -150, "u-palesa", "completed", 96, 2],
  ];
  return rows.map(([title, domain, type, day, ownerId, status, score, findings], i) => ({
    id: `ca-${i + 1}`,
    title,
    domain,
    type,
    scheduledFor: clock.iso(day, 10),
    ownerId,
    status,
    score,
    findings,
    ...stamp(clock, Math.max(1, -day)),
  }));
}

export function seedIncidents(clock: SeedClock): Incident[] {
  const rows: [string, ComplianceDomain, Incident["severity"], Incident["status"], string, number, number | null, string][] = [
    ["Suspected phishing email targeting finance team", "Information Security", "medium", "investigating", "u-thabo", -2, null, "Several finance team members received an email impersonating a supplier and requesting banking detail changes."],
    ["Near-miss: unsecured load at Rustenburg site", "Health, Safety & Environment", "high", "open", "u-palesa", -1, null, "A pallet was moved without load straps. No injuries. Site team paused work and re-briefed."],
    ["Client report sent to incorrect recipient", "Regulatory", "medium", "resolved", "u-kagiso", -40, -35, "A status report was emailed to the wrong client contact. Recipient confirmed deletion."],
    ["Expired visitor badges in use", "Operational Controls", "low", "resolved", "u-sipho", -70, -66, "Visitor badges were not collected at reception. Process updated."],
    ["Laptop left in vehicle", "Information Security", "low", "resolved", "u-zanele", -95, -94, "Encrypted laptop stolen from a vehicle. Device remotely wiped."],
  ];
  return rows.map(([title, domain, severity, status, reportedBy, reported, resolved, description], i) => ({
    id: `inc-${i + 1}`,
    title,
    domain,
    severity,
    status,
    reportedBy,
    reportedAt: clock.iso(reported, 11),
    resolvedAt: resolved === null ? null : clock.iso(resolved, 15),
    description,
    ...stamp(clock, -reported),
  }));
}

export function seedComplianceEvents(clock: SeedClock): ComplianceEvent[] {
  const rows: [string, ComplianceEvent["category"], number, number, number, number, string][] = [
    ["Q4 Compliance Assessment", "Assessment", 5, 10, 0, 60, "Internal"],
    ["Policy Review Committee", "Governance", 8, 14, 0, 60, "Boardroom 1"],
    ["HSE Compliance Check", "Operations", 14, 9, 0, 90, "Rustenburg Site"],
    ["Cybersecurity Briefing", "Training", 9, 11, 0, 45, "Microsoft Teams"],
  ];
  return rows.map(([title, category, day, hour, minute, duration, location], i) => {
    const startsAt = clock.iso(day, hour, minute);
    return {
      id: `ce-${i + 1}`,
      title,
      category,
      startsAt,
      endsAt: new Date(new Date(startsAt).getTime() + duration * 60_000).toISOString(),
      location,
      ...stamp(clock, 15),
    };
  });
}
