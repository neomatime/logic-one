import { beforeEach, describe, expect, it } from "vitest";
import { CURRENT_USER_ID } from "@/data/seeds";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";

/** Exercises the mock repositories end to end against fake IndexedDB. */
beforeEach(async () => {
  setSessionActor(CURRENT_USER_ID);
  await database.reset();
});

describe("documents repository", () => {
  it("supports the full document lifecycle", async () => {
    const r = repositories.documents;
    const folder = await r.createFolder({ name: "Board Packs", parentId: null, ownerTeam: "Governance" });
    const file = new File(["hello world"], "Q4 Pack.txt", { type: "text/plain" });
    const doc = await r.upload({ file, folderId: folder.id, category: "Reference", ownerTeam: "Governance" });
    expect(doc.versions[0]?.blobId).toBeDefined();
    // jsdom + fake-indexeddb cannot round-trip Blob methods; real browsers are covered by Playwright.
    expect(await r.getFile(doc.versions[0]!.blobId!)).toBeTruthy();

    await expect(r.upload({ file, folderId: folder.id, category: "Reference", ownerTeam: "Governance" })).rejects.toThrow(/already exists/);

    const renamed = await r.updateDocument(doc.id, { name: "Q4 Board Pack.txt", category: "Register" });
    expect(renamed.name).toBe("Q4 Board Pack.txt");

    const v2 = await r.replaceVersion(doc.id, new File(["v2"], "Q4 Board Pack.txt", { type: "text/plain" }), "Updated figures");
    expect(v2.versions).toHaveLength(2);

    await expect(r.purge(doc.id)).rejects.toThrow(/Recycle Bin/);
    await r.moveToRecycleBin(doc.id);
    expect((await r.listDocuments()).find((d) => d.id === doc.id)?.deletedAt).toBeTruthy();
    await r.restore(doc.id);
    expect((await r.listDocuments()).find((d) => d.id === doc.id)?.deletedAt).toBeNull();
    await r.moveToRecycleBin(doc.id);
    await r.purge(doc.id);
    expect((await r.listDocuments()).some((d) => d.id === doc.id)).toBe(false);

    const audit = await repositories.system.listAuditEvents();
    expect(audit.some((e) => e.action === "document.purged")).toBe(true);
  });

  it("prevents moving a folder into its own subfolder", async () => {
    await expect(repositories.documents.updateFolder("f-policies", { parentId: "f-pol-it" })).rejects.toThrow(/itself/);
  });
});

describe("learning repository", () => {
  it("completes a course, issues a certificate and closes the linked obligation", async () => {
    const r = repositories.learning;
    const course = (await r.listCourses()).find((c) => c.id === "c-cyber")!;
    for (const l of course.modules.flatMap((m) => m.lessons)) await r.completeLesson(course.id, l.id);
    const assessment = (await r.listAssessments()).find((a) => a.id === course.finalTestId)!;

    const wrong = await r.submitAssessment(assessment.id, assessment.questions.map((q) => (q.correctIndex + 1) % q.options.length));
    expect(wrong).toMatchObject({ passed: false, revealAnswers: false });
    const right = await r.submitAssessment(assessment.id, assessment.questions.map((q) => q.correctIndex));
    expect(right).toMatchObject({ passed: true, score: 100, revealAnswers: true });

    const progress = (await r.listProgress()).find((p) => p.courseId === course.id && p.userId === CURRENT_USER_ID)!;
    expect(progress.completedAt).toBeTruthy();
    expect((await r.listCertifications()).some((c) => c.courseId === course.id && c.userId === CURRENT_USER_ID)).toBe(true);
    const obligation = (await repositories.compliance.listObligations()).find((o) => o.assigneeId === CURRENT_USER_ID && o.linkedCourseId === course.id)!;
    expect(obligation.status).toBe("completed");
  });

  it("enforces the maximum number of attempts", async () => {
    const r = repositories.learning;
    const course = (await r.listCourses()).find((c) => c.id === "c-hse")!;
    for (const l of course.modules.flatMap((m) => m.lessons)) await r.completeLesson(course.id, l.id);
    const a = (await r.listAssessments()).find((x) => x.id === course.finalTestId)!;
    const wrong = a.questions.map((q) => (q.correctIndex + 1) % q.options.length);
    for (let i = 0; i < a.maxAttempts; i += 1) await r.submitAssessment(a.id, wrong);
    await expect(r.submitAssessment(a.id, wrong)).rejects.toThrow(/attempts/);
  });
});

describe("compliance repository", () => {
  it("records an acknowledgement and completes the obligation", async () => {
    const c = repositories.compliance;
    await c.acknowledgePolicy("pol-infosec");
    const acks = await c.listAcknowledgements();
    expect(acks.some((a) => a.userId === CURRENT_USER_ID && a.policyVersionId === "pol-infosec-v3.0")).toBe(true);
    const ob = (await c.listObligations()).find((o) => o.assigneeId === CURRENT_USER_ID && o.linkedPolicyId === "pol-infosec")!;
    expect(ob.status).toBe("completed");
  });

  it("submits the annual declaration separately from acknowledgements", async () => {
    const c = repositories.compliance;
    const open = (await c.listDeclarations()).find((d) => d.userId === CURRENT_USER_ID && !d.submittedAt)!;
    await expect(c.submitDeclaration(open.id, [{ id: "s1", text: "x", answer: "disclose", disclosure: "" }])).rejects.toThrow(/disclosure/);
    const done = await c.submitDeclaration(open.id, [{ id: "s1", text: "x", answer: "confirm" }]);
    expect(done.submittedAt).toBeTruthy();
    const ob = (await c.listObligations()).find((o) => o.linkedDeclarationId === open.id)!;
    expect(ob.status).toBe("completed");
  });

  it("never withdraws completed evidence and audits withdrawals", async () => {
    const c = repositories.compliance;
    const obligations = await c.listObligations();
    const completed = obligations.find((o) => o.status === "completed")!;
    await expect(c.withdrawObligation(completed.id, "Assigned in error")).rejects.toThrow(/evidence/);
    const open = obligations.find((o) => o.status === "open" && o.kind === "task")!;
    const withdrawn = await c.withdrawObligation(open.id, "Assigned in error");
    expect(withdrawn).toMatchObject({ status: "withdrawn", withdrawnReason: "Assigned in error" });
    expect((await repositories.system.listAuditEvents()).some((e) => e.action === "obligation.withdrawn" && e.entityId === open.id)).toBe(true);
  });
});

describe("performance repository", () => {
  it("locks finalised reviews as history", async () => {
    const p = repositories.performance;
    const review = (await p.listReviews()).find((r) => r.status === "finalised")!;
    await expect(p.updateReview(review.id, { outcome: "changed" })).rejects.toThrow(/history/);
  });

  it("creates, updates and withdraws external training", async () => {
    const p = repositories.performance;
    const rec = await p.createExternalTraining({
      programme: "PMP", provider: "PMI", type: "Certification", qualificationLevel: "Professional", focusArea: "Professional Certifications",
      startDate: new Date().toISOString(), targetCompletion: new Date(Date.now() + 9e9).toISOString(), progress: 0, status: "planned", cost: 9000, milestones: [],
    });
    const updated = await p.updateExternalTraining(rec.id, { status: "completed" });
    expect(updated).toMatchObject({ progress: 100 });
    expect(updated.completedAt).toBeTruthy();
    await expect(p.deleteExternalTraining(rec.id)).rejects.toThrow(/planned/);
  });
});
