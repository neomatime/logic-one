import { daysUntil, dueStatus } from "@/lib/dates";
import type { Acknowledgement, ComplianceDomain, ComplianceObligation, Declaration, Policy, User } from "@/types/domain";

export const DOMAINS: ComplianceDomain[] = ["Regulatory", "Internal Governance", "Information Security", "Health, Safety & Environment", "Operational Controls"];

export function latestVersion(policy: Policy) {
  return policy.versions[policy.versions.length - 1];
}

export type AckState = "acknowledged" | "pending" | "not-required";

export function policyAckState(policy: Policy, acks: Acknowledgement[], userId: string): AckState {
  if (!policy.requiresAcknowledgement || policy.status !== "active") return "not-required";
  const latest = latestVersion(policy);
  return acks.some((a) => a.userId === userId && a.policyVersionId === latest?.id) ? "acknowledged" : "pending";
}

/** Share of active employees who acknowledged the current version. */
export function acknowledgementRate(policy: Policy, acks: Acknowledgement[], users: User[]): number {
  const active = users.filter((u) => u.status === "active");
  if (!policy.requiresAcknowledgement || active.length === 0) return 100;
  const latest = latestVersion(policy);
  const done = active.filter((u) => acks.some((a) => a.userId === u.id && a.policyVersionId === latest?.id)).length;
  return (done / active.length) * 100;
}

/** An obligation is on track when it is completed or not yet overdue. Withdrawn items are excluded. */
export function isOnTrack(o: ComplianceObligation, today = new Date()) {
  return o.status === "completed" || daysUntil(o.dueDate, today) >= 0;
}

export function isOverdue(o: ComplianceObligation, today = new Date()) {
  return o.status !== "completed" && o.status !== "withdrawn" && daysUntil(o.dueDate, today) < 0;
}

export function complianceScore(obligations: ComplianceObligation[], today = new Date()): number {
  const relevant = obligations.filter((o) => o.status !== "withdrawn");
  if (relevant.length === 0) return 100;
  return (relevant.filter((o) => isOnTrack(o, today)).length / relevant.length) * 100;
}

export function domainScores(obligations: ComplianceObligation[], today = new Date()) {
  return DOMAINS.map((domain) => ({ label: domain, value: complianceScore(obligations.filter((o) => o.domain === domain), today) }));
}

export function openObligations(obligations: ComplianceObligation[]) {
  return obligations.filter((o) => o.status === "open" || o.status === "in-progress");
}

/** The declaration that matters now: an outstanding one first, otherwise the latest submitted. */
export function currentDeclaration(userId: string, declarations: Declaration[]): Declaration | undefined {
  const mine = declarations.filter((d) => d.userId === userId && d.kind === "annual-compliance").sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  return mine.find((d) => !d.submittedAt) ?? mine[0];
}

export interface ComplianceSummaryItem {
  key: string;
  label: string;
  done: boolean;
  status: string;
  tone: "teal" | "amber" | "danger" | "success";
  href: string;
}

/** The four personal compliance indicators shown on the Overview. */
export function myComplianceSummary(
  userId: string,
  policies: Policy[],
  acks: Acknowledgement[],
  declarations: Declaration[],
  obligations: ComplianceObligation[],
  today = new Date(),
): ComplianceSummaryItem[] {
  const pending = policies.filter((p) => policyAckState(p, acks, userId) === "pending");
  const declaration = currentDeclaration(userId, declarations);
  const training = obligations
    .filter((o) => o.assigneeId === userId && o.kind === "training" && o.status !== "withdrawn")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .find((o) => o.status !== "completed");
  const coc = policies.find((p) => p.code === "POL-001");
  const cocState = coc ? policyAckState(coc, acks, userId) : "not-required";

  const declDue = declaration && !declaration.submittedAt ? dueStatus(declaration.dueDate, today) : null;
  const trainingDue = training ? dueStatus(training.dueDate, today) : null;

  return [
    {
      key: "acks",
      label: "Policy Acknowledgements",
      done: pending.length === 0,
      status: pending.length === 0 ? "Up to date" : `${pending.length} pending`,
      tone: pending.length === 0 ? "teal" : "amber",
      href: "/compliance/policies",
    },
    {
      key: "declaration",
      label: "Annual Declarations",
      done: !declDue,
      status: declDue ? declDue.label : "Completed",
      tone: declDue ? (declDue.tone === "overdue" ? "danger" : "amber") : "success",
      href: "/compliance/obligations",
    },
    {
      key: "training",
      label: training ? training.title.replace("Complete ", "").replace("Essentials", "Training") : "Mandatory Training",
      done: !training,
      status: trainingDue ? trainingDue.label : "Completed",
      tone: trainingDue ? (trainingDue.tone === "overdue" ? "danger" : "amber") : "success",
      href: training?.linkedCourseId ? `/learning/library/${training.linkedCourseId}` : "/learning",
    },
    {
      key: "coc",
      label: "Code of Conduct",
      done: cocState !== "pending",
      status: cocState === "pending" ? "Action required" : "Acknowledged",
      tone: cocState === "pending" ? "amber" : "success",
      href: "/compliance/policies",
    },
  ];
}
