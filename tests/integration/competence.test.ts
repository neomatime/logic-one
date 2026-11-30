import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";
import type { Assessment, CourseCompetence } from "@/types/domain";

const r = repositories.learning;
const JOHN = "u-john";
const HR = "u-lerato";
const EMPLOYEE = "u-naledi";
const DAY = 24 * 60 * 60 * 1000;

const right = (a: Assessment) => a.questions.map((q) => q.correctIndex);
const wrong = (a: Assessment) => a.questions.map((q) => (q.correctIndex + 1) % q.options.length);

async function assessment(id: string) {
  const a = (await r.listAssessments()).find((x) => x.id === id);
  if (!a) throw new Error(`Assessment ${id} missing`);
  return a;
}

async function course(id: string) {
  const c = (await r.listCourses()).find((x) => x.id === id);
  if (!c) throw new Error(`Course ${id} missing`);
  return c;
}

async function record(userId: string, courseId: string) {
  return (await r.listCompetence()).find((x) => x.userId === userId && x.courseId === courseId);
}

/** Completes every lesson and passes every module quiz of a course as the current actor. */
async function completeModules(courseId: string) {
  const c = await course(courseId);
  const quizzes = (await r.listAssessments()).filter((a) => a.kind === "module" && a.courseId === courseId);
  for (const m of c.modules) {
    for (const l of m.lessons.filter((x) => x.status === "published")) await r.completeLesson(courseId, l.id);
    const quiz = quizzes.find((q) => q.moduleId === m.id);
    if (quiz && quiz.questions.length > 0) await r.submitAssessment(quiz.id, right(quiz));
  }
}

async function failAll(courseId: string) {
  const final = await assessment(`a-${courseId}`);
  for (let i = 0; i < final.maxAttempts; i += 1) await r.submitAssessment(final.id, wrong(final));
}

async function shiftExpiry(userId: string, courseId: string, expiresAt: string) {
  const all = await database.read("competenceRecords");
  await database.write(
    "competenceRecords",
    all.map((x) => (x.userId === userId && x.courseId === courseId ? { ...x, expiresAt } : x)),
  );
}

const lesson = { title: "Intro", type: "reading" as const, durationMinutes: 5, content: "Read me", status: "published" as const };
const noTest: CourseCompetence = { required: false, passMark: 80, maxAttempts: 3, validityMonths: 12 };
const withTest: CourseCompetence = { required: true, passMark: 80, maxAttempts: 2, validityMonths: 12 };
/** A validity the type forbids, to check the repository rejects it at runtime too. */
const invalidValidity = (months: number) => months as unknown as CourseCompetence["validityMonths"];

beforeEach(async () => {
  setSessionActor(JOHN);
  await database.reset();
});

describe("course competence", () => {
  it("module quiz blocks until lessons done, then unlimited retries reveal answers", async () => {
    const progress = await database.read("learningProgress");
    await database.write("learningProgress", progress.filter((p) => !(p.userId === JOHN && p.courseId === "c-logic-one")));
    const quiz = await assessment("mq-c-logic-one-m1");
    await expect(r.submitAssessment(quiz.id, right(quiz))).rejects.toThrow("Finish this module's lessons first.");
    const c = await course("c-logic-one");
    for (const l of c.modules[0]!.lessons) await r.completeLesson(c.id, l.id);
    for (let i = 0; i < 5; i += 1) {
      const attempt = await r.submitAssessment(quiz.id, wrong(quiz));
      expect(attempt).toMatchObject({ passed: false, revealAnswers: true });
    }
    expect(await r.submitAssessment(quiz.id, right(quiz))).toMatchObject({ passed: true, revealAnswers: true });
    const quiz3 = await assessment("mq-c-logic-one-m3");
    await expect(r.submitAssessment(quiz3.id, right(quiz3))).rejects.toThrow("Finish this module's lessons first.");
  });

  it("final test is locked until every module is complete", async () => {
    const final = await assessment("a-c-logic-one");
    await expect(r.submitAssessment(final.id, right(final))).rejects.toThrow("Complete every module before the final test.");
  });

  it("passing the final test awards competence with expiry and renews the certificate", async () => {
    await completeModules("c-logic-one");
    const final = await assessment("a-c-logic-one");
    const failed = await r.submitAssessment(final.id, wrong(final));
    expect(failed).toMatchObject({ passed: false, revealAnswers: false });
    const passed = await r.submitAssessment(final.id, right(final));
    expect(passed).toMatchObject({ passed: true, score: 100, revealAnswers: true });

    const rec = (await record(JOHN, "c-logic-one"))!;
    expect(rec.status).toBe("competent");
    expect(rec.attemptsUsed).toBe(2);
    expect(rec.awardedAt).toBeTruthy();
    const days = (new Date(rec.expiresAt!).getTime() - new Date(rec.awardedAt!).getTime()) / DAY;
    expect(days).toBeGreaterThan(360);
    expect(rec.history.map((e) => e.type)).toEqual(expect.arrayContaining(["attempt-failed", "awarded"]));
    const cert = (await r.listCertifications()).find((x) => x.userId === JOHN && x.courseId === "c-logic-one")!;
    expect(cert.expiresAt).toBe(rec.expiresAt);
    await expect(r.submitAssessment(final.id, right(final))).rejects.toThrow(/already competent/);
  });

  it("failing every attempt makes the learner not yet competent", async () => {
    await completeModules("c-logic-one");
    await failAll("c-logic-one");
    const rec = (await record(JOHN, "c-logic-one"))!;
    expect(rec.status).toBe("not-yet-competent");
    expect(rec.attemptsUsed).toBe(3);
    expect(rec.history.filter((e) => e.type === "attempt-failed")).toHaveLength(3);
    const final = await assessment("a-c-logic-one");
    await expect(r.submitAssessment(final.id, wrong(final))).rejects.toThrow(/attempts/);
  });

  it("grantAttempts requires permission and a reason, and reopens attempts", async () => {
    await completeModules("c-logic-one");
    await failAll("c-logic-one");

    setSessionActor(EMPLOYEE);
    await expect(r.grantAttempts("c-logic-one", JOHN, 2, "Retake after coaching")).rejects.toThrow(/permission/);

    setSessionActor(HR);
    await expect(r.grantAttempts("c-logic-one", JOHN, 2, "no")).rejects.toThrow(/reason/);
    await expect(r.grantAttempts("c-logic-one", JOHN, 6, "Retake after coaching")).rejects.toThrow(/between 1 and 5/);
    const rec = await r.grantAttempts("c-logic-one", JOHN, 2, "Retake after coaching");
    expect(rec).toMatchObject({ status: "in-progress", attemptsAllowed: 5, attemptsUsed: 3 });
    expect(rec.history.at(-1)).toMatchObject({ type: "attempts-granted", by: HR, amount: 2, detail: "Retake after coaching" });
    const audit = await database.read("auditEvents");
    expect(audit.some((e) => e.action === "learning.attempts-granted")).toBe(true);

    setSessionActor(JOHN);
    const final = await assessment("a-c-logic-one");
    expect(await r.submitAssessment(final.id, right(final))).toMatchObject({ passed: true });
  });

  it("managers see and grant only for their own reports; HR sees everyone", async () => {
    const MANAGER = "u-thabo";
    const OUTSIDER = "u-sipho";
    const users = await database.read("users");
    await database.write("users", users.map((u) => (u.id === EMPLOYEE ? { ...u, managerId: MANAGER } : u)));
    for (const userId of [EMPLOYEE, OUTSIDER]) {
      setSessionActor(userId);
      await completeModules("c-logic-one");
      await failAll("c-logic-one");
    }

    setSessionActor(MANAGER);
    const visible = await r.listCompetence();
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.every((x) => x.userId === EMPLOYEE || x.userId === MANAGER)).toBe(true);
    expect(visible.some((x) => x.userId === EMPLOYEE && x.courseId === "c-logic-one")).toBe(true);
    await expect(r.grantAttempts("c-logic-one", OUTSIDER, 1, "Retake after coaching")).rejects.toThrow("You can only grant extra attempts to people in your team.");
    expect(await r.grantAttempts("c-logic-one", EMPLOYEE, 1, "Retake after coaching")).toMatchObject({ status: "in-progress" });

    setSessionActor(HR);
    const all = await r.listCompetence();
    expect(all.some((x) => x.userId === OUTSIDER)).toBe(true);
    expect(all.some((x) => x.userId === EMPLOYEE)).toBe(true);
    expect(await r.grantAttempts("c-logic-one", OUTSIDER, 1, "Retake after coaching")).toMatchObject({ status: "in-progress" });
  });

  it("grantAttempts is refused for a competent or not-started learner", async () => {
    setSessionActor(HR);
    const message = "Extra attempts can only be granted to someone who has used final-test attempts and is not competent.";
    await expect(r.grantAttempts("c-infosec", JOHN, 1, "Just because")).rejects.toThrow(message);
    await expect(r.grantAttempts("c-hive", JOHN, 1, "Just because")).rejects.toThrow(message);
    setSessionActor(JOHN);
    const c = await course("c-hse");
    await r.completeLesson(c.id, c.modules[0]!.lessons[0]!.id);
    setSessionActor(HR);
    expect((await record(JOHN, "c-hse"))?.status).toBe("in-progress");
    await expect(r.grantAttempts("c-hse", JOHN, 1, "Just because")).rejects.toThrow(message);
  });

  it("expiry resets attempts, notifies and reopens linked obligations", async () => {
    await completeModules("c-cyber");
    const final = await assessment("a-c-cyber");
    await r.submitAssessment(final.id, right(final));
    const linked = async () => (await database.read("obligations")).find((o) => o.assigneeId === JOHN && o.linkedCourseId === "c-cyber")!;
    expect((await linked()).status).toBe("completed");

    await shiftExpiry(JOHN, "c-cyber", new Date(Date.now() - DAY).toISOString());
    const rec = (await record(JOHN, "c-cyber"))!;
    expect(rec.status).toBe("expired");
    expect(rec.attemptsUsed).toBe(0);
    expect(rec.attemptsAllowed).toBe(3);
    expect(rec.history.at(-1)?.type).toBe("expired");
    const obligation = await linked();
    expect(obligation.status).toBe("open");
    const dueInDays = (new Date(obligation.dueDate).getTime() - Date.now()) / DAY;
    expect(dueInDays).toBeGreaterThan(29);
    expect(dueInDays).toBeLessThan(31);
    const notes = await database.read("notifications");
    expect(notes.filter((n) => n.userId === JOHN && n.title === "Cybersecurity Essentials competence has expired")).toHaveLength(1);

    // Expired again only once, and re-qualification works with a fresh set of attempts.
    await r.listCompetence();
    expect((await record(JOHN, "c-cyber"))!.history.filter((e) => e.type === "expired")).toHaveLength(1);
    expect(await r.submitAssessment(final.id, right(final))).toMatchObject({ passed: true });
    expect((await record(JOHN, "c-cyber"))!.status).toBe("competent");
  });

  it("a reminder is sent once within 30 days of expiry", async () => {
    await shiftExpiry(JOHN, "c-infosec", new Date(Date.now() + 10 * DAY).toISOString());
    await r.listCompetence();
    await r.listCompetence();
    const rec = (await record(JOHN, "c-infosec"))!;
    expect(rec.status).toBe("competent");
    expect(rec.history.filter((e) => e.type === "reminder-sent")).toHaveLength(1);
    const c = await course("c-infosec");
    const notes = (await database.read("notifications")).filter((n) => n.userId === JOHN && n.title.startsWith(`${c.title} competence expires on`));
    expect(notes).toHaveLength(1);
    expect(notes[0]!.category).toBe("learning");
  });

  it("publishing a course that needs a test requires final-test questions", async () => {
    const created = await r.createCourse({ title: "Forklift Safety", summary: "Safe operation", collection: "foundations", level: "Foundation", tags: [], competence: withTest });
    expect(created.finalTestId).toBeTruthy();
    const final = await assessment(created.finalTestId!);
    expect(final).toMatchObject({ kind: "final", moduleId: null, title: "Forklift Safety - Final test", status: "draft", passMark: 80, maxAttempts: 2 });

    const withModule = await r.addModule(created.id, "Pre-use checks");
    const moduleId = withModule.modules[0]!.id;
    await r.addLesson(created.id, moduleId, lesson);
    await expect(r.updateCourse(created.id, { status: "published" })).rejects.toThrow("Add at least one question to the final test before publishing.");
    await r.saveQuestion(final.id, { prompt: "Check forks?", options: ["Yes", "No"], correctIndex: 0 });
    expect((await assessment(final.id)).status).toBe("draft"); // a draft course publishes its test on publish

    const quiz = await r.createModuleQuiz(created.id, moduleId);
    expect(quiz).toMatchObject({ kind: "module", moduleId, passMark: 70, maxAttempts: 0, status: "published" });
    await expect(r.createModuleQuiz(created.id, moduleId)).rejects.toThrow();
    await expect(r.updateCourse(created.id, { status: "published" })).rejects.toThrow("Module quiz for Pre-use checks has no questions.");
    await r.saveQuestion(quiz.id, { prompt: "Tyres?", options: ["Check", "Ignore"], correctIndex: 0 });
    expect((await r.updateCourse(created.id, { status: "published" })).status).toBe("published");
  });

  it("a published course's newly required final test goes live with its first question", async () => {
    const created = await r.createCourse({ title: "Visitor Sign-in", summary: "Front desk", collection: "foundations", level: "Foundation", tags: [], competence: noTest });
    const withModule = await r.addModule(created.id, "Arrivals");
    await r.addLesson(created.id, withModule.modules[0]!.id, lesson);
    await r.updateCourse(created.id, { status: "published" });

    const on = await r.updateCompetence(created.id, { ...withTest });
    expect(on.status).toBe("published");
    const draft = await assessment(on.finalTestId!);
    expect(draft).toMatchObject({ kind: "final", status: "draft", questions: [] });

    setSessionActor(EMPLOYEE);
    await completeModules(created.id);
    await expect(r.submitAssessment(draft.id, [])).rejects.toThrow("This test isn't ready yet.");
    expect((await record(EMPLOYEE, created.id))!.status).toBe("in-progress");

    setSessionActor(JOHN);
    await r.saveQuestion(draft.id, { prompt: "Sign the register?", options: ["Yes", "No"], correctIndex: 0 });
    const live = await assessment(draft.id);
    expect(live.status).toBe("published");

    setSessionActor(EMPLOYEE);
    expect(await r.submitAssessment(live.id, right(live))).toMatchObject({ passed: true, revealAnswers: true });
    expect((await record(EMPLOYEE, created.id))!.status).toBe("competent");
  });

  it("turning the test off keeps existing competent records", async () => {
    const c = await course("c-infosec");
    const updated = await r.updateCompetence(c.id, { ...c.competence, required: false });
    expect(updated.competence.required).toBe(false);
    expect((await record(JOHN, "c-infosec"))!.status).toBe("competent");

    // New finishers of a course without a test end as completed, with a certificate that never expires.
    await r.updateCompetence("c-logic-one", { ...noTest });
    await completeModules("c-logic-one");
    const rec = (await record(JOHN, "c-logic-one"))!;
    expect(rec.status).toBe("completed");
    expect(rec.history.at(-1)?.type).toBe("completed");
    const cert = (await r.listCertifications()).find((x) => x.userId === JOHN && x.courseId === "c-logic-one")!;
    expect(cert.expiresAt).toBeNull();
  });

  it("turning the test on leaves past completers as completed until they pass the final test", async () => {
    const created = await r.createCourse({ title: "Office Etiquette", summary: "Be kind", collection: "foundations", level: "Foundation", tags: [], competence: noTest });
    expect(created.finalTestId).toBeNull();
    const withModule = await r.addModule(created.id, "Basics");
    await r.addLesson(created.id, withModule.modules[0]!.id, lesson);
    await r.updateCourse(created.id, { status: "published" });
    await completeModules(created.id);
    expect((await record(JOHN, created.id))!.status).toBe("completed");

    const on = await r.updateCompetence(created.id, { ...withTest });
    expect(on.finalTestId).toBeTruthy();
    expect((await record(JOHN, created.id))!.status).toBe("completed");
    const final = await assessment(on.finalTestId!);
    expect(final).toMatchObject({ kind: "final", passMark: 80, maxAttempts: 2 });

    await expect(r.submitAssessment(final.id, [0])).rejects.toThrow("This test isn't ready yet.");
    await r.saveQuestion(final.id, { prompt: "Say please?", options: ["Yes", "No"], correctIndex: 0 });
    const fresh = await assessment(final.id);
    expect(fresh.status).toBe("published");
    expect(await r.submitAssessment(fresh.id, right(fresh))).toMatchObject({ passed: true });
    expect((await record(JOHN, created.id))!.status).toBe("competent");

    await r.updateCompetence(created.id, { ...withTest, passMark: 90, maxAttempts: 4, validityMonths: 24 });
    expect(await assessment(final.id)).toMatchObject({ passMark: 90, maxAttempts: 4 });
    const kept = (await record(JOHN, created.id))!;
    expect(kept.status).toBe("competent");
    const days = (new Date(kept.expiresAt!).getTime() - new Date(kept.awardedAt!).getTime()) / DAY;
    expect(days).toBeLessThan(370);
  });

  it("a published final test or module quiz can't lose its last question; a draft one can", async () => {
    for (const id of ["a-c-logic-one", "mq-c-logic-one-m1"]) {
      const a = await assessment(id);
      expect(a.status).toBe("published");
      for (const q of a.questions.slice(1)) await r.removeQuestion(id, q.id);
      await expect(r.removeQuestion(id, a.questions[0]!.id)).rejects.toThrow("A live test needs at least one question.");
      expect((await assessment(id)).questions).toHaveLength(1);
    }
    const created = await r.createCourse({ title: "Draft Only", summary: "", collection: "foundations", level: "Foundation", tags: [], competence: withTest });
    const draft = await r.saveQuestion(created.finalTestId!, { prompt: "Q?", options: ["Yes", "No"], correctIndex: 0 });
    expect((await r.removeQuestion(draft.id, draft.questions[0]!.id)).questions).toHaveLength(0);
  });

  it("re-enabling the test on a published course publishes a draft final test that has questions", async () => {
    const created = await r.createCourse({ title: "Ladder Safety", summary: "", collection: "foundations", level: "Foundation", tags: [], competence: noTest });
    const withModule = await r.addModule(created.id, "Setup");
    await r.addLesson(created.id, withModule.modules[0]!.id, lesson);
    await r.updateCourse(created.id, { status: "published" });
    const on = await r.updateCompetence(created.id, { ...withTest });
    await r.updateCompetence(created.id, { ...noTest });
    await r.saveQuestion(on.finalTestId!, { prompt: "Three points of contact?", options: ["Yes", "No"], correctIndex: 0 });
    expect((await assessment(on.finalTestId!)).status).toBe("draft");
    await r.updateCompetence(created.id, { ...withTest });
    expect((await assessment(on.finalTestId!)).status).toBe("published");
  });

  it("validates validity, pass mark and attempts in the repository", async () => {
    const base = { title: "Bad", summary: "", collection: "foundations" as const, level: "Foundation" as const, tags: [] };
    await expect(r.createCourse({ ...base, competence: { ...withTest, validityMonths: invalidValidity(5) } })).rejects.toThrow(/Validity/);
    await expect(r.createCourse({ ...base, competence: { ...withTest, maxAttempts: 11 } })).rejects.toThrow("Allow at most 10 attempts.");
    await expect(r.updateCompetence("c-logic-one", { ...withTest, validityMonths: invalidValidity(18) })).rejects.toThrow(/Validity/);
    expect(await r.updateCompetence("c-logic-one", { ...withTest, maxAttempts: 10, validityMonths: null })).toMatchObject({ competence: { maxAttempts: 10, validityMonths: null } });

    const before = (await course("c-logic-one")).competence;
    await expect(r.updateAssessment("a-c-logic-one", { passMark: 0 })).rejects.toThrow("The pass mark must be between 1 and 100.");
    await expect(r.updateAssessment("a-c-logic-one", { maxAttempts: 11 })).rejects.toThrow("Allow at most 10 attempts.");
    await expect(r.updateAssessment("a-c-logic-one", { maxAttempts: 0 })).rejects.toThrow("Allow at least one attempt.");
    await expect(r.updateAssessment("mq-c-logic-one-m1", { passMark: 101 })).rejects.toThrow("The pass mark must be between 1 and 100.");
    expect((await course("c-logic-one")).competence).toEqual(before);
    expect(await assessment("a-c-logic-one")).toMatchObject({ passMark: before.passMark, maxAttempts: before.maxAttempts });
    await r.updateAssessment("a-c-logic-one", { passMark: 75, maxAttempts: 4 });
    expect((await course("c-logic-one")).competence).toMatchObject({ passMark: 75, maxAttempts: 4 });
  });

  it("turning the test off completes everyone who finished every module; competent stays", async () => {
    const created = await r.createCourse({ title: "Crane Signals", summary: "", collection: "foundations", level: "Foundation", tags: [], competence: withTest });
    const withModule = await r.addModule(created.id, "Signals");
    await r.addLesson(created.id, withModule.modules[0]!.id, lesson);
    await r.saveQuestion(created.finalTestId!, { prompt: "Stop signal?", options: ["Fist", "Wave"], correctIndex: 0 });
    await r.updateCourse(created.id, { status: "published" });
    const final = await assessment(created.finalTestId!);

    setSessionActor(EMPLOYEE); // finished modules, failed every attempt
    await completeModules(created.id);
    for (let i = 0; i < final.maxAttempts; i += 1) await r.submitAssessment(final.id, wrong(final));
    setSessionActor(HR); // competent
    await completeModules(created.id);
    await r.submitAssessment(final.id, right(final));
    setSessionActor(JOHN); // finished modules, no attempt yet
    await completeModules(created.id);

    const statuses = async () => Object.fromEntries((await database.read("competenceRecords")).filter((x) => x.courseId === created.id).map((x) => [x.userId, x]));
    const before = await statuses();
    expect(before[EMPLOYEE]!.status).toBe("not-yet-competent");
    expect(before[JOHN]!.status).toBe("in-progress");

    await r.updateCompetence(created.id, { ...noTest });
    const after = await statuses();
    expect(after[EMPLOYEE]!.status).toBe("completed");
    expect(after[JOHN]!.status).toBe("completed");
    expect(after[HR]).toEqual(before[HR]);
    const done = (await database.read("learningProgress")).filter((p) => p.courseId === created.id);
    expect(done.every((p) => p.completedAt)).toBe(true);
  });
});
