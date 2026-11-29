import type { KpiRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import { EDITABLE, weightTotal } from "@/features/kpis/services/kpi-logic";
import { MAX_STORED_FILE_BYTES } from "@/data/demo-config";
import type { ID, KpiAgreement, KpiAttestation, KpiObjective } from "@/types/domain";
import { database } from "./database";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const agreements = collection("kpiAgreements");
const templates = collection("kpiTemplates");
const users = collection("users");

async function userName(id: ID) {
  const u = (await users.all()).find((x) => x.id === id);
  return u ? `${u.firstName} ${u.lastName}` : id;
}

function entry(action: string, note: string) {
  return { id: createId("kh"), at: nowIso(), actorId: getMockActor(), action, note };
}

function snapshot(objectives: KpiObjective[]) {
  return objectives.map(({ progressUpdates: _p, ...o }) => o);
}

function assertWeights(objectives: Pick<KpiObjective, "weight">[]) {
  if (objectives.length === 0) throw new RepositoryError("Add at least one objective.", "validation");
  const total = weightTotal(objectives);
  if (Math.abs(total - 100) > 0.001) throw new RepositoryError(`Objective weightings must total 100% (currently ${total}%).`, "validation");
}

async function load(id: ID) {
  return agreements.find(id);
}

function requireRole(a: KpiAgreement, role: "employee" | "manager") {
  const actor = getMockActor();
  const ok = role === "employee" ? a.employeeId === actor : a.managerId === actor;
  if (!ok) throw new RepositoryError(role === "employee" ? "Only the employee named on this agreement can do this." : "Only the employee's manager can do this.", "validation");
}

function requireStatus(a: KpiAgreement, ...statuses: KpiAgreement["status"][]) {
  if (!statuses.includes(a.status)) throw new RepositoryError("This action is not available at the agreement's current stage.", "conflict");
}

async function attestation(a: KpiAgreement, kind: KpiAttestation["kind"], role: KpiAttestation["role"], intent: string): Promise<KpiAttestation> {
  const actor = getMockActor();
  return { id: createId("att"), kind, role, userId: actor, userName: await userName(actor), intent, agreementVersion: a.version, signedAt: nowIso(), simulated: true };
}

async function save(a: KpiAgreement, patch: Partial<KpiAgreement>, action: string, note: string) {
  const next = await agreements.patch(a.id, { ...patch, history: [...a.history, entry(action, note)] });
  await recordAudit(`kpi.${action}`, "KpiAgreement", a.id, `${note} (${a.title})`);
  return next;
}

export const mockKpiRepository: KpiRepository = {
  listAgreements: () => request(() => agreements.all()),

  createAgreement: (input) =>
    request(async () => {
      const actor = getMockActor();
      const employee = (await users.all()).find((u) => u.id === input.employeeId);
      if (!employee) throw new RepositoryError("Choose an employee.", "validation");
      const existing = (await agreements.all()).find((a) => a.employeeId === input.employeeId && a.cycle === input.cycle && a.status !== "withdrawn" && a.status !== "archived");
      if (existing) throw new RepositoryError(`${employee.firstName} already has a ${input.cycle} agreement.`, "conflict");
      const objectives: KpiObjective[] = input.objectives.map((o) => ({ ...o, id: createId("obj"), actual: 0, progressUpdates: [] }));
      const created = await agreements.insert(
        {
          title: input.title,
          employeeId: input.employeeId,
          managerId: actor,
          cycle: input.cycle,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
          status: "draft",
          version: 1,
          objectives,
          attestations: [],
          amendmentRequests: [],
          versions: [{ version: 1, createdAt: nowIso(), createdBy: actor, summary: "Agreement drafted.", objectives: snapshot(objectives) }],
          quarterlyReviews: [],
          finalAssessment: null,
          history: [entry("created", "Agreement drafted")],
          completedAt: null,
          withdrawnReason: null,
        },
        "kpa",
      );
      await recordAudit("kpi.created", "KpiAgreement", created.id, `Drafted ${created.title}`);
      return created;
    }),

  updateDraft: (id, input) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "manager");
      if (!EDITABLE.includes(a.status)) throw new RepositoryError("Signed or submitted agreements cannot be edited directly. Request an amendment instead.", "conflict");
      const objectives: KpiObjective[] = input.objectives.map((o) => {
        const prev = a.objectives.find((x) => x.id === o.id);
        return { ...o, id: o.id ?? createId("obj"), actual: prev?.actual ?? 0, progressUpdates: prev?.progressUpdates ?? [] };
      });
      return agreements.patch(id, { title: input.title, periodStart: input.periodStart, periodEnd: input.periodEnd, objectives, history: [...a.history, entry("edited", "Draft updated")] });
    }),

  submitToEmployee: (id, summary) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "manager");
      requireStatus(a, "draft", "amendment-requested");
      assertWeights(a.objectives);
      const isAmendment = a.status === "amendment-requested";
      const version = isAmendment ? a.version + 1 : a.version;
      return save(
        a,
        {
          status: "pending-employee",
          version,
          versions: isAmendment ? [...a.versions, { version, createdAt: nowIso(), createdBy: getMockActor(), summary: summary || "Amended in response to the employee's request.", objectives: snapshot(a.objectives) }] : a.versions.map((v) => (v.version === version ? { ...v, objectives: snapshot(a.objectives) } : v)),
          amendmentRequests: a.amendmentRequests.map((r) => (r.resolvedAt ? r : { ...r, resolvedAt: nowIso() })),
          attestations: [],
        },
        "submitted",
        isAmendment ? `Version ${version} sent to employee` : "Sent to employee for review",
      );
    }),

  requestAmendment: (id, reason) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "employee");
      requireStatus(a, "pending-employee");
      if (reason.trim().length < 10) throw new RepositoryError("Explain the amendment you need (at least 10 characters).", "validation");
      return save(a, { status: "amendment-requested", amendmentRequests: [...a.amendmentRequests, { id: createId("am"), requestedBy: getMockActor(), reason: reason.trim(), requestedAt: nowIso(), resolvedAt: null }] }, "amendment-requested", "Employee requested amendments");
    }),

  employeeSign: (id, intent) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "employee");
      requireStatus(a, "pending-employee");
      const att = await attestation(a, "agreement", "employee", intent);
      return save(a, { status: "pending-manager", attestations: [...a.attestations, att] }, "employee-signed", `Employee accepted v${a.version} (demo attestation)`);
    }),

  managerSign: (id, intent) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "manager");
      requireStatus(a, "pending-manager");
      if (!a.attestations.some((x) => x.kind === "agreement" && x.role === "employee" && x.agreementVersion === a.version)) throw new RepositoryError("The employee must sign this version first.", "conflict");
      const att = await attestation(a, "agreement", "manager", intent);
      return save(a, { status: "active", attestations: [...a.attestations, att] }, "activated", `Manager countersigned v${a.version}; agreement active and locked`);
    }),

  recordProgress: (id, objectiveId, input) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "employee");
      requireStatus(a, "active");
      let evidence = null;
      if (input.evidence) {
        let blobId: string | undefined;
        if (input.evidence.size <= MAX_STORED_FILE_BYTES) {
          blobId = createId("blob");
          await database.putBlob(blobId, input.evidence);
        }
        evidence = { blobId, fileName: input.evidence.name, sizeBytes: input.evidence.size };
      }
      const objectives = a.objectives.map((o) =>
        o.id === objectiveId ? { ...o, actual: input.value, progressUpdates: [...o.progressUpdates, { id: createId("pu"), at: nowIso(), by: getMockActor(), value: input.value, comment: input.comment, evidence }] } : o,
      );
      const obj = a.objectives.find((o) => o.id === objectiveId);
      if (!obj) throw new RepositoryError("Objective not found.", "not-found");
      return save(a, { objectives }, "progress", `Progress updated on “${obj.title}”`);
    }),

  addQuarterlyReview: (id, input) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "manager");
      requireStatus(a, "active");
      if (a.quarterlyReviews.some((r) => r.quarter === input.quarter)) throw new RepositoryError(`A ${input.quarter} review has already been recorded.`, "conflict");
      if (input.ratings.length !== a.objectives.length) throw new RepositoryError("Rate every objective.", "validation");
      return save(a, { quarterlyReviews: [...a.quarterlyReviews, { id: createId("qr"), quarter: input.quarter, reviewerId: getMockActor(), reviewedAt: nowIso(), feedback: input.feedback, ratings: input.ratings }] }, "quarterly-review", `${input.quarter} review recorded`);
    }),

  submitSelfAssessment: (id, input) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "employee");
      requireStatus(a, "active", "final-assessment");
      if (a.finalAssessment?.selfSubmittedAt) throw new RepositoryError("Your self-assessment has already been submitted.", "conflict");
      if (input.ratings.length !== a.objectives.length) throw new RepositoryError("Rate every objective.", "validation");
      return save(a, { status: "final-assessment", finalAssessment: { selfRatings: input.ratings, selfComment: input.comment, selfSubmittedAt: nowIso(), managerRatings: [], managerComment: "", overallRating: null, managerSubmittedAt: null } }, "self-assessment", "Self-assessment submitted");
    }),

  submitManagerAssessment: (id, input) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "manager");
      requireStatus(a, "final-assessment");
      if (!a.finalAssessment?.selfSubmittedAt) throw new RepositoryError("Wait for the employee's self-assessment.", "conflict");
      if (a.finalAssessment.managerSubmittedAt) throw new RepositoryError("Final ratings have already been submitted.", "conflict");
      if (input.ratings.length !== a.objectives.length) throw new RepositoryError("Rate every objective.", "validation");
      return save(a, { finalAssessment: { ...a.finalAssessment, managerRatings: input.ratings, managerComment: input.comment, overallRating: input.overallRating, managerSubmittedAt: nowIso() } }, "final-ratings", `Manager final rating ${input.overallRating}/5 recorded`);
    }),

  acknowledgeFinal: (id, input) =>
    request(async () => {
      const a = await load(id);
      requireStatus(a, "final-assessment");
      if (!a.finalAssessment?.managerSubmittedAt) throw new RepositoryError("Final ratings have not been submitted yet.", "conflict");
      const actor = getMockActor();
      const role = actor === a.employeeId ? "employee" : actor === a.managerId ? "manager" : null;
      if (!role) throw new RepositoryError("Only the employee and manager can acknowledge the results.", "validation");
      if (a.attestations.some((x) => x.kind === "final-assessment" && x.role === role)) throw new RepositoryError("You have already acknowledged these results.", "conflict");
      const att = await attestation(a, "final-assessment", role, input.intent);
      const attestations = [...a.attestations, att];
      const both = ["employee", "manager"].every((r) => attestations.some((x) => x.kind === "final-assessment" && x.role === r));
      const finalAssessment = role === "employee" && input.disagreement?.trim() ? { ...a.finalAssessment, disagreement: input.disagreement.trim() } : a.finalAssessment;
      return save(
        a,
        { attestations, finalAssessment, status: both ? "completed" : a.status, completedAt: both ? nowIso() : null },
        both ? "completed" : "final-acknowledged",
        both ? "Final assessment acknowledged by both parties; agreement completed" : `${role === "employee" ? "Employee" : "Manager"} acknowledged final results${finalAssessment?.disagreement && role === "employee" ? " and recorded disagreement" : ""}`,
      );
    }),

  resolveDispute: (id, resolution) =>
    request(async () => {
      const a = await load(id);
      if (!a.finalAssessment?.disagreement) throw new RepositoryError("There is no recorded disagreement on this agreement.", "validation");
      return save(a, { finalAssessment: { ...a.finalAssessment, hrResolution: resolution } }, "hr-resolution", "HR recorded a resolution to the disagreement");
    }),

  withdraw: (id, reason) =>
    request(async () => {
      const a = await load(id);
      requireStatus(a, "pending-employee", "amendment-requested", "pending-manager");
      return save(a, { status: "withdrawn", withdrawnReason: reason }, "withdrawn", `Agreement withdrawn: ${reason}`);
    }),

  deleteDraft: (id) =>
    request(async () => {
      const a = await load(id);
      requireRole(a, "manager");
      requireStatus(a, "draft");
      if (a.versions.length > 1 || a.history.some((h) => h.action === "submitted")) throw new RepositoryError("Agreements that were sent to the employee are kept. Withdraw it instead.", "conflict");
      await agreements.remove(id);
      await recordAudit("kpi.draft-deleted", "KpiAgreement", id, `Deleted draft ${a.title}`);
    }),

  archive: (id) =>
    request(async () => {
      const a = await load(id);
      requireStatus(a, "completed");
      return save(a, { status: "archived" }, "archived", "Completed agreement archived");
    }),

  getEvidence: (blobId) => database.getBlob(blobId),

  listTemplates: () => request(() => templates.all()),
  saveTemplate: (input) =>
    request(async () => {
      assertWeights(input.objectives);
      if (input.id) return templates.patch(input.id, { name: input.name, description: input.description, objectives: input.objectives });
      return templates.insert({ name: input.name, description: input.description, objectives: input.objectives }, "kt");
    }),
  deleteTemplate: (id) => request(() => templates.remove(id)),
};
