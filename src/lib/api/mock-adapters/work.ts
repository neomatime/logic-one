import type { EvidenceRepository, WorkRepository } from "@/lib/api/contracts";
import { MAX_STORED_FILE_BYTES } from "@/data/demo-config";
import { buildAnnualReview, lockedRecordIds, visibleWork } from "@/features/my-work/services/work-logic";
import { createId } from "@/lib/utils";
import type { ID, WorkRecordType } from "@/types/domain";
import { database } from "./database";
import { collection, getMockActor, nowIso, RepositoryError, request } from "./runtime";

const items = collection("workItems");
const entries = collection("workEntries");
const achievements = collection("workAchievements");
const links = collection("workKpiLinks");
const attachments = collection("evidenceAttachments");
const audit = collection("workAuditEvents");
const agreements = collection("kpiAgreements");
const reviews = collection("annualReviews");

const store = { task: items, entry: entries, achievement: achievements } as const;

async function log(recordType: WorkRecordType | "link" | "attachment" | "review", recordId: ID, action: string, summary: string) {
  await audit.insert({ actorId: getMockActor(), recordType, recordId, action, summary }, "wae");
}

async function isLocked(recordId: ID) {
  return lockedRecordIds(await links.all(), await agreements.all(), await reviews.all()).has(recordId);
}

/** Owner-only access. Managers can read linked evidence but never alter it. */
function assertOwner(record: { userId: ID }) {
  if (record.userId !== getMockActor()) throw new RepositoryError("Only the employee who owns this record can change it.", "validation");
}

async function assertEditable(record: { id: ID; userId: ID }) {
  assertOwner(record);
  if (await isLocked(record.id)) {
    throw new RepositoryError("This record supports a completed performance review and cannot be changed. Add a correction or explanation instead.", "conflict");
  }
}

function revision(record: Record<string, unknown>, summary: string) {
  const { revisions: _r, corrections: _c, ...snapshot } = record;
  return { id: createId("rev"), at: nowIso(), by: getMockActor(), summary, snapshot };
}

function mine<T extends { userId: ID }>(list: T[]) {
  const actor = getMockActor();
  return list.filter((r) => r.userId === actor);
}

async function removeLinksAndAttachments(recordId: ID) {
  await links.save((await links.all()).filter((l) => l.recordId !== recordId));
  const atts = await attachments.all();
  for (const a of atts.filter((x) => x.recordId === recordId)) if (a.blobId) await database.deleteBlob(a.blobId);
  await attachments.save(atts.filter((x) => x.recordId !== recordId));
}

export const mockWorkRepository: WorkRepository = {
  listItems: () => request(async () => mine(await items.all())),

  createItem: (input) =>
    request(async () => {
      const item = await items.insert({ ...input, userId: getMockActor(), carriedFrom: null, completedAt: input.status === "completed" ? nowIso() : null, revisions: [], corrections: [] }, "wi");
      await log("task", item.id, "created", `Created task “${item.title}”`);
      return item;
    }),

  updateItem: (id, patch) =>
    request(async () => {
      const current = await items.find(id);
      await assertEditable(current);
      if (patch.status === "blocked" && !(patch.blocker ?? current.blocker)?.trim()) throw new RepositoryError("Describe the blocker so it can be communicated.", "validation");
      const status = patch.status ?? current.status;
      const next = await items.patch(id, {
        ...patch,
        blocker: status === "blocked" ? (patch.blocker ?? current.blocker) : (patch.blocker ?? current.blocker ?? null),
        completedAt: status === "completed" ? (current.completedAt ?? nowIso()) : null,
        revisions: [...current.revisions, revision(current as unknown as Record<string, unknown>, Object.keys(patch).join(", "))],
      });
      await log("task", id, "updated", `Updated task “${next.title}” (${Object.keys(patch).join(", ")})`);
      return next;
    }),

  deleteItem: (id) =>
    request(async () => {
      const current = await items.find(id);
      await assertEditable(current);
      await removeLinksAndAttachments(id);
      await items.remove(id);
      await log("task", id, "deleted", `Deleted task “${current.title}”`);
    }),

  carryForward: (ids, toDate) =>
    request(async () => {
      const moved = [];
      for (const id of ids) {
        const t = await items.find(id);
        assertOwner(t);
        if (await isLocked(id)) continue;
        moved.push(await items.patch(id, { plannedDate: toDate, carriedFrom: t.carriedFrom ?? t.plannedDate, revisions: [...t.revisions, revision(t as unknown as Record<string, unknown>, "carried forward")] }));
      }
      await log("task", ids.join(","), "carried-forward", `Carried ${moved.length} unfinished task(s) forward`);
      return moved;
    }),

  listEntries: () => request(async () => mine(await entries.all())),
  createEntry: (input) =>
    request(async () => {
      const entry = await entries.insert({ ...input, userId: getMockActor(), revisions: [], corrections: [] }, "we");
      await log("entry", entry.id, "created", `Logged “${entry.title}”`);
      return entry;
    }),
  updateEntry: (id, patch) =>
    request(async () => {
      const current = await entries.find(id);
      await assertEditable(current);
      const next = await entries.patch(id, { ...patch, revisions: [...current.revisions, revision(current as unknown as Record<string, unknown>, Object.keys(patch).join(", "))] });
      await log("entry", id, "updated", `Updated work log entry “${next.title}”`);
      return next;
    }),
  deleteEntry: (id) =>
    request(async () => {
      const current = await entries.find(id);
      await assertEditable(current);
      await removeLinksAndAttachments(id);
      await entries.remove(id);
      await log("entry", id, "deleted", `Deleted work log entry “${current.title}”`);
    }),

  listAchievements: () => request(async () => mine(await achievements.all())),
  createAchievement: (input) =>
    request(async () => {
      const a = await achievements.insert({ ...input, userId: getMockActor(), revisions: [], corrections: [] }, "wa");
      await log("achievement", a.id, "created", `Recorded achievement “${a.title}”`);
      return a;
    }),
  updateAchievement: (id, patch) =>
    request(async () => {
      const current = await achievements.find(id);
      await assertEditable(current);
      const next = await achievements.patch(id, { ...patch, revisions: [...current.revisions, revision(current as unknown as Record<string, unknown>, Object.keys(patch).join(", "))] });
      await log("achievement", id, "updated", `Updated achievement “${next.title}”`);
      return next;
    }),
  deleteAchievement: (id) =>
    request(async () => {
      const current = await achievements.find(id);
      await assertEditable(current);
      await removeLinksAndAttachments(id);
      await achievements.remove(id);
      await log("achievement", id, "deleted", `Deleted achievement “${current.title}”`);
    }),

  addCorrection: (recordType, id, text) =>
    request(async () => {
      if (text.trim().length < 5) throw new RepositoryError("Write at least a short sentence.", "validation");
      const col = store[recordType];
      const current = await col.find(id);
      assertOwner(current);
      const correction = { id: createId("cor"), at: nowIso(), by: getMockActor(), text: text.trim() };
      await (col.patch as (id: ID, p: object) => Promise<unknown>)(id, { corrections: [...current.corrections, correction] });
      await log(recordType, id, "correction", "Added a correction / explanation");
    }),

  listLinks: () => request(async () => mine(await links.all())),
  setLinks: (recordType, recordId, objectives) =>
    request(async () => {
      const record = await store[recordType].find(recordId);
      assertOwner(record);
      if (recordType === "task" && "personal" in record && record.personal && objectives.length) {
        throw new RepositoryError("Personal notes cannot be used as KPI evidence. Turn off “Personal” first.", "validation");
      }
      const all = await links.all();
      const existing = all.filter((l) => l.recordId === recordId);
      const closed = new Set((await agreements.all()).filter((a) => a.status === "completed" || a.status === "archived").map((a) => a.id));
      const removingLocked = existing.some((l) => closed.has(l.agreementId) && !objectives.some((o) => o.objectiveId === l.objectiveId));
      if (removingLocked) throw new RepositoryError("Links used in a completed review cannot be removed.", "conflict");
      const keep = all.filter((l) => l.recordId !== recordId);
      const next = objectives.map((o) => existing.find((l) => l.objectiveId === o.objectiveId) ?? { id: createId("wkl"), createdAt: nowIso(), updatedAt: nowIso(), userId: getMockActor(), recordType, recordId, ...o });
      await links.save([...keep, ...next]);
      await log("link", recordId, "linked", `Linked to ${next.length} KPI objective(s)`);
      return next;
    }),

  listAttachments: () => request(async () => mine(await attachments.all())),
  addAttachment: (recordType, recordId, input) =>
    request(async () => {
      const record = await store[recordType].find(recordId);
      assertOwner(record);
      if (input.url) {
        let parsed: URL;
        try {
          parsed = new URL(input.url);
        } catch {
          throw new RepositoryError("Enter a valid link starting with https://", "validation");
        }
        if (!["https:", "http:"].includes(parsed.protocol)) throw new RepositoryError("Only web links are supported.", "validation");
        const att = await attachments.insert({ userId: getMockActor(), recordType, recordId, kind: "link", name: input.name?.trim() || parsed.hostname, url: parsed.toString(), blobId: null, sizeBytes: null }, "ea");
        await log("attachment", recordId, "attached", `Attached link ${att.name}`);
        return att;
      }
      if (!input.file) throw new RepositoryError("Choose a file or enter a link.", "validation");
      let blobId: string | null = null;
      if (input.file.size <= MAX_STORED_FILE_BYTES) {
        blobId = createId("blob");
        await database.putBlob(blobId, input.file);
      }
      const att = await attachments.insert({ userId: getMockActor(), recordType, recordId, kind: "file", name: input.file.name, url: null, blobId, sizeBytes: input.file.size }, "ea");
      await log("attachment", recordId, "attached", `Attached file ${att.name}`);
      return att;
    }),
  removeAttachment: (id) =>
    request(async () => {
      const att = await attachments.find(id);
      assertOwner(att);
      if (await isLocked(att.recordId)) throw new RepositoryError("Evidence used in a completed review cannot be removed.", "conflict");
      if (att.blobId) await database.deleteBlob(att.blobId);
      await attachments.remove(id);
      await log("attachment", att.recordId, "detached", `Removed ${att.name}`);
    }),
  getAttachmentFile: (blobId) => database.getBlob(blobId),

  listAudit: () => request(async () => (await audit.all()).filter((e) => e.actorId === getMockActor())),
};

export const mockEvidenceRepository: EvidenceRepository = {
  getAgreementWork: (agreementId) =>
    request(async () => {
      const agreement = await agreements.find(agreementId);
      const actor = getMockActor();
      if (actor !== agreement.employeeId && actor !== agreement.managerId) throw new RepositoryError("Only the employee and their manager can view this evidence.", "validation");
      return visibleWork(
        { items: await items.all(), entries: await entries.all(), achievements: await achievements.all(), links: await links.all(), attachments: await attachments.all() },
        agreement.employeeId,
        actor,
        agreement.id,
      );
    }),

  listAnnualReviews: () =>
    request(async () => {
      const actor = getMockActor();
      // Managers only see reviews once the employee has submitted them.
      return (await reviews.all()).filter((r) => r.employeeId === actor || (r.managerId === actor && r.status === "submitted"));
    }),

  generateAnnualReview: (agreementId) =>
    request(async () => {
      const agreement = await agreements.find(agreementId);
      if (agreement.employeeId !== getMockActor()) throw new RepositoryError("Only the employee can generate their review draft.", "validation");
      const existing = (await reviews.all()).find((r) => r.agreementId === agreementId);
      if (existing?.status === "submitted") throw new RepositoryError("This review has already been submitted and is preserved as a snapshot.", "conflict");
      const data = visibleWork(
        { items: await items.all(), entries: await entries.all(), achievements: await achievements.all(), links: await links.all(), attachments: await attachments.all() },
        agreement.employeeId,
        agreement.employeeId,
        agreement.id,
      );
      const built = buildAnnualReview(agreement, data);
      const fields = { ...built, status: "draft" as const, generatedAt: nowIso(), submittedAt: null };
      const review = existing
        ? await reviews.patch(existing.id, fields)
        : await reviews.insert({ ...fields, employeeComments: "", omittedEvidence: "" }, "ar");
      await log("review", review.id, "generated", "Generated annual review draft");
      return review;
    }),

  updateAnnualReview: (id, patch) =>
    request(async () => {
      const r = await reviews.find(id);
      if (r.employeeId !== getMockActor()) throw new RepositoryError("Only the employee can edit their comments.", "validation");
      if (r.status === "submitted") throw new RepositoryError("Submitted reviews are immutable snapshots.", "conflict");
      return reviews.patch(id, patch);
    }),

  submitAnnualReview: (id) =>
    request(async () => {
      const r = await reviews.find(id);
      if (r.employeeId !== getMockActor()) throw new RepositoryError("Only the employee can submit their review.", "validation");
      if (r.status === "submitted") throw new RepositoryError("Already submitted.", "conflict");
      const next = await reviews.patch(id, { status: "submitted", submittedAt: nowIso() });
      await log("review", id, "submitted", "Submitted annual review draft to manager");
      return next;
    }),
};
