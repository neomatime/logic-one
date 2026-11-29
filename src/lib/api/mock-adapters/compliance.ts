import type { ComplianceRepository } from "@/lib/api/contracts";
import { declarationCycleLabel } from "@/lib/dates";
import { createId } from "@/lib/utils";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const policies = collection("policies");
const acknowledgements = collection("acknowledgements");
const declarations = collection("declarations");
const obligations = collection("obligations");
const assessments = collection("complianceAssessments");
const incidents = collection("incidents");
const events = collection("complianceEvents");
const users = collection("users");

export const mockComplianceRepository: ComplianceRepository = {
  listPolicies: () => request(() => policies.all()),

  createPolicy: ({ summary, body, ...input }) =>
    request(async () => {
      const policy = await policies.insert(
        { ...input, status: "draft", versions: [{ id: createId("pv"), version: "0.1", publishedAt: nowIso(), summary, body }] },
        "pol",
      );
      await recordAudit("policy.created", "Policy", policy.id, `Created draft policy ${policy.title}`);
      return policy;
    }),

  updatePolicy: (id, patch) =>
    request(async () => {
      const policy = await policies.patch(id, patch);
      await recordAudit("policy.updated", "Policy", id, `Updated metadata for ${policy.title}`);
      return policy;
    }),

  publishPolicyVersion: (id, input) =>
    request(async () => {
      const current = await policies.find(id);
      if (current.versions.some((v) => v.version === input.version)) {
        throw new RepositoryError(`Version ${input.version} already exists.`, "conflict");
      }
      const version = { id: createId("pv"), version: input.version, publishedAt: nowIso(), summary: input.summary, body: input.body };
      const policy = await policies.patch(id, { versions: [...current.versions, version], status: "active" });
      if (policy.requiresAcknowledgement) {
        const activeUsers = (await users.all()).filter((u) => u.status === "active");
        for (const user of activeUsers) {
          await obligations.insert(
            {
              title: `Acknowledge ${policy.title} v${version.version}`,
              description: `Read version ${version.version} of the ${policy.title} and confirm your acknowledgement.`,
              kind: "policy-acknowledgement",
              domain: policy.domain,
              assigneeId: user.id,
              assignedBy: getMockActor(),
              dueDate: input.dueDate,
              status: "open",
              linkedPolicyId: policy.id,
              completedAt: null,
            },
            "obl",
          );
        }
      }
      await recordAudit("policy.published", "Policy", id, `Published ${policy.title} v${version.version}`);
      return policy;
    }),

  archivePolicy: (id) =>
    request(async () => {
      const policy = await policies.patch(id, { status: "archived" });
      await recordAudit("policy.archived", "Policy", id, `Archived ${policy.title}`);
      return policy;
    }),

  listAcknowledgements: () => request(() => acknowledgements.all()),

  acknowledgePolicy: (policyId) =>
    request(async () => {
      const policy = await policies.find(policyId);
      if (policy.status !== "active") throw new RepositoryError("Only active policies can be acknowledged.", "validation");
      const latest = policy.versions[policy.versions.length - 1];
      if (!latest) throw new RepositoryError("This policy has no published version.", "validation");
      const userId = getMockActor();
      const existing = (await acknowledgements.all()).find((a) => a.userId === userId && a.policyVersionId === latest.id);
      if (existing) return existing;
      const ack = await acknowledgements.insert(
        { policyId, policyVersionId: latest.id, userId, acknowledgedAt: nowIso(), statement: "I confirm that I have read, understood and will comply with this policy." },
        "ack",
      );
      for (const o of (await obligations.all()).filter((o) => o.assigneeId === userId && o.linkedPolicyId === policyId && (o.status === "open" || o.status === "in-progress"))) {
        await obligations.patch(o.id, { status: "completed", completedAt: nowIso() });
      }
      await recordAudit("policy.acknowledged", "Policy", policyId, `Acknowledged ${policy.title} v${latest.version}`);
      return ack;
    }),

  listDeclarations: () => request(() => declarations.all()),

  createDeclarationRequirement: ({ userId, dueDate }) =>
    request(async () => {
      const due = new Date(dueDate);
      const label = declarationCycleLabel(due);
      const all = await declarations.all();
      if (all.some((d) => d.userId === userId && d.kind === "annual-compliance" && d.cycleLabel === label)) {
        throw new RepositoryError(`A declaration for the ${label} cycle already exists for this employee.`, "conflict");
      }
      const declaration = await declarations.insert(
        { userId, kind: "annual-compliance", cycleLabel: label, dueDate, submittedAt: null, statements: [] },
        "dec",
      );
      await obligations.insert(
        {
          title: "Annual Compliance Declaration",
          description: "Confirm your compliance with HIMARK policies and disclose any conflicts, gifts or exceptions.",
          kind: "declaration",
          domain: "Internal Governance",
          assigneeId: userId,
          assignedBy: getMockActor(),
          dueDate,
          status: "open",
          linkedDeclarationId: declaration.id,
          completedAt: null,
        },
        "obl",
      );
      await recordAudit("declaration.required", "Declaration", declaration.id, `Requested ${label} annual declaration`);
      return declaration;
    }),

  submitDeclaration: (id, statements) =>
    request(async () => {
      const declaration = await declarations.find(id);
      if (declaration.userId !== getMockActor()) throw new RepositoryError("You can only submit your own declaration.", "validation");
      if (declaration.submittedAt) throw new RepositoryError("This declaration has already been submitted.", "conflict");
      const missing = statements.find((s) => s.answer === "disclose" && !s.disclosure?.trim());
      if (missing) throw new RepositoryError("Please describe each disclosure.", "validation");
      const updated = await declarations.patch(id, { statements, submittedAt: nowIso() });
      for (const o of (await obligations.all()).filter((o) => o.linkedDeclarationId === id && o.status !== "withdrawn")) {
        await obligations.patch(o.id, { status: "completed", completedAt: nowIso() });
      }
      await recordAudit("declaration.submitted", "Declaration", id, `Submitted ${declaration.cycleLabel} annual declaration`);
      return updated;
    }),

  listObligations: () => request(() => obligations.all()),

  createObligation: (input) =>
    request(async () => {
      const obligation = await obligations.insert({ ...input, status: "open", assignedBy: getMockActor(), completedAt: null }, "obl");
      await recordAudit("obligation.assigned", "ComplianceObligation", obligation.id, `Assigned "${obligation.title}"`);
      return obligation;
    }),

  updateObligation: (id, patch) =>
    request(async () => {
      const current = await obligations.find(id);
      if (current.status === "withdrawn") throw new RepositoryError("Withdrawn obligations cannot be changed.", "validation");
      const completing = patch.status === "completed" && current.status !== "completed";
      if (completing && current.kind !== "task") {
        throw new RepositoryError("This obligation completes automatically when the linked acknowledgement, declaration or training is done.", "validation");
      }
      const obligation = await obligations.patch(id, {
        ...patch,
        completedAt: patch.status ? (patch.status === "completed" ? (current.completedAt ?? nowIso()) : null) : current.completedAt,
      });
      await recordAudit("obligation.updated", "ComplianceObligation", id, `Updated "${obligation.title}"`);
      return obligation;
    }),

  withdrawObligation: (id, reason) =>
    request(async () => {
      const current = await obligations.find(id);
      if (current.status === "completed") throw new RepositoryError("Completed obligations hold compliance evidence and cannot be withdrawn.", "validation");
      const obligation = await obligations.patch(id, { status: "withdrawn", withdrawnReason: reason });
      await recordAudit("obligation.withdrawn", "ComplianceObligation", id, `Withdrew "${obligation.title}": ${reason}`);
      return obligation;
    }),

  listAssessments: () => request(() => assessments.all()),
  createAssessment: (input) =>
    request(async () => {
      const a = await assessments.insert(input, "ca");
      await recordAudit("assessment.scheduled", "ComplianceAssessment", a.id, `Scheduled ${a.title}`);
      return a;
    }),
  updateAssessment: (id, patch) => request(() => assessments.patch(id, patch)),
  deleteAssessment: (id) =>
    request(async () => {
      const a = await assessments.find(id);
      if (a.status === "completed") throw new RepositoryError("Completed assessments are retained as evidence.", "validation");
      await assessments.remove(id);
      await recordAudit("assessment.cancelled", "ComplianceAssessment", id, `Cancelled ${a.title}`);
    }),

  listIncidents: () => request(() => incidents.all()),
  createIncident: (input) =>
    request(async () => {
      const incident = await incidents.insert({ ...input, status: "open", reportedBy: getMockActor(), reportedAt: nowIso(), resolvedAt: null }, "inc");
      await recordAudit("incident.reported", "Incident", incident.id, `Reported incident: ${incident.title}`);
      return incident;
    }),
  updateIncident: (id, patch) =>
    request(async () => {
      const current = await incidents.find(id);
      const resolvedAt = patch.status ? (patch.status === "resolved" ? (current.resolvedAt ?? nowIso()) : null) : current.resolvedAt;
      return incidents.patch(id, { ...patch, resolvedAt });
    }),

  listEvents: () => request(() => events.all()),
};
