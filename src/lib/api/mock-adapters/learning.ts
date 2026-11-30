import { finalTestUnlocked, isTestUsable, moduleStates } from "@/features/learning/services/competence";
import type { LearningRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import type { Assessment, CompetenceRecord, Course, CourseCompetence, ID, LearningProgress, Lesson } from "@/types/domain";
import { viewer } from "./explore";
import {
  awardCompetence,
  canManageCompetence,
  competenceRecords,
  ensureRecord,
  findRecord,
  managedLearners,
  recordCompletion,
  recordFailedAttempt,
  refreshExpiry,
} from "./learning-competence";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const courses = collection("courses");
const assessments = collection("assessments");
const assignments = collection("learningAssignments");
const progress = collection("learningProgress");
const sessions = collection("trainingSessions");
const certifications = collection("certifications");

function mapLessons(course: Course, fn: (lessons: Lesson[], moduleId: ID) => Lesson[]): Course["modules"] {
  return course.modules.map((m) => ({ ...m, lessons: fn(m.lessons, m.id) }));
}

function findLesson(course: Course, lessonId: ID) {
  for (const m of course.modules) {
    const lesson = m.lessons.find((l) => l.id === lessonId);
    if (lesson) return lesson;
  }
  return undefined;
}

/** Published lessons a learner must complete for the course to be complete. */
export function requiredLessonIds(course: Course): ID[] {
  return course.modules.flatMap((m) => m.lessons.filter((l) => l.status === "published").map((l) => l.id));
}

async function upsertProgress(courseId: ID, update: (p: LearningProgress) => Partial<LearningProgress>): Promise<LearningProgress> {
  const userId = getMockActor();
  const existing = (await progress.all()).find((p) => p.courseId === courseId && p.userId === userId);
  const base: LearningProgress =
    existing ??
    (await progress.insert(
      { courseId, userId, completedLessonIds: [], attempts: [], startedAt: nowIso(), completedAt: null, lastActivityAt: nowIso() },
      "lp",
    ));
  return progress.patch(base.id, { ...update(base), lastActivityAt: nowIso() });
}

/** Final-test attempts allowed per learner, matching the course settings form. */
const MAX_ATTEMPTS = 10;
const VALIDITY_MONTHS: (number | null)[] = [6, 12, 24, 36, null];

function validatePassMark(passMark: number) {
  if (!Number.isInteger(passMark) || passMark < 1 || passMark > 100) throw new RepositoryError("The pass mark must be between 1 and 100.", "validation");
}

function validateMaxAttempts(maxAttempts: number) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new RepositoryError("Allow at least one attempt.", "validation");
  if (maxAttempts > MAX_ATTEMPTS) throw new RepositoryError(`Allow at most ${MAX_ATTEMPTS} attempts.`, "validation");
}

function validateCompetence(c: CourseCompetence) {
  validatePassMark(c.passMark);
  validateMaxAttempts(c.maxAttempts);
  if (!VALIDITY_MONTHS.includes(c.validityMonths)) throw new RepositoryError("Validity must be 6, 12, 24 or 36 months, or never expire.", "validation");
}

/** Creates the course's (empty, draft) final test, mirroring the course's pass mark and attempts. */
async function createFinalTest(course: Course, title = `${course.title} - Final test`): Promise<Assessment> {
  const test = await assessments.insert(
    { courseId: course.id, kind: "final", moduleId: null, title, passMark: course.competence.passMark, maxAttempts: course.competence.maxAttempts, status: "draft", questions: [] },
    "a",
  );
  await courses.patch(course.id, { finalTestId: test.id });
  return test;
}

/** A course that needs a test can't be published with an empty final test or module quiz. */
async function assertPublishable(course: Course) {
  const all = (await assessments.all()).filter((a) => a.courseId === course.id);
  if (course.competence.required) {
    const final = all.find((a) => a.id === course.finalTestId);
    if (!final || final.questions.length === 0) throw new RepositoryError("Add at least one question to the final test before publishing.", "validation");
  }
  for (const m of course.modules) {
    if (all.some((a) => a.kind === "module" && a.moduleId === m.id && a.questions.length === 0)) {
      throw new RepositoryError(`Module quiz for ${m.title} has no questions.`, "validation");
    }
  }
}

/**
 * Called after any learning activity. Courses without a test complete (status
 * "completed", certificate without expiry) once every module is complete. Courses with
 * a test are decided by the final test alone.
 */
async function evaluateCompletion(course: Course, record: LearningProgress): Promise<LearningProgress> {
  const competence = await ensureRecord(course, record.userId);
  if (course.competence.required) return record;
  const states = moduleStates(course, record, await assessments.all());
  if (!finalTestUnlocked(states)) return record;
  await recordCompletion(course, competence);
  return record.completedAt ? record : progress.patch(record.id, { completedAt: nowIso() });
}

/**
 * The test was turned off: everyone who has finished every module completes now (Not yet
 * competent included), through the usual completion logic. Competent records stay as they are.
 */
async function completeFinishedLearners(course: Course) {
  for (const record of (await progress.all()).filter((p) => p.courseId === course.id)) {
    await evaluateCompletion(course, record);
  }
}

export const mockLearningRepository: LearningRepository = {
  listCourses: () => request(() => courses.all()),

  createCourse: (input) =>
    request(async () => {
      validateCompetence(input.competence);
      const course = await courses.insert(
        { ...input, competence: { ...input.competence }, finalTestId: null, status: "draft", coverSeed: Math.floor(Math.random() * 1000), modules: [], ownerId: getMockActor() },
        "c",
      );
      if (course.competence.required) await createFinalTest(course);
      await recordAudit("course.created", "Course", course.id, `Created course ${course.title}`);
      return courses.find(course.id);
    }),

  updateCourse: (id, patch) =>
    request(async () => {
      if (patch.status === "published") {
        const current = await courses.find(id);
        await assertPublishable(current);
        const final = current.finalTestId ? (await assessments.all()).find((a) => a.id === current.finalTestId) : undefined;
        if (current.competence.required && final?.status === "draft") await assessments.patch(final.id, { status: "published" });
      }
      const course = await courses.patch(id, patch);
      await recordAudit(patch.status === "archived" ? "course.archived" : "course.updated", "Course", id, `${patch.status === "archived" ? "Archived" : "Updated"} ${course.title}`);
      return course;
    }),

  updateCompetence: (courseId, competence) =>
    request(async () => {
      validateCompetence(competence);
      const before = await courses.find(courseId);
      const course = await courses.patch(courseId, { competence: { ...competence } });
      const final = course.finalTestId ? (await assessments.all()).find((a) => a.id === course.finalTestId) : undefined;
      if (final) {
        // Re-enabling the test on a live course: a draft final test that already has questions goes live now.
        const goLive = course.status === "published" && competence.required && final.status === "draft" && final.questions.length > 0;
        await assessments.patch(final.id, { passMark: competence.passMark, maxAttempts: competence.maxAttempts, ...(goLive ? { status: "published" as const } : {}) });
      } else if (competence.required) await createFinalTest(course);
      if (before.competence.required && !competence.required) await completeFinishedLearners(course);
      await recordAudit("course.competence-updated", "Course", courseId, `Updated competence settings for ${course.title}`);
      return courses.find(courseId);
    }),

  addModule: (courseId, title) =>
    request(async () => {
      const course = await courses.find(courseId);
      return courses.patch(courseId, { modules: [...course.modules, { id: createId("mod"), title, lessons: [] }] });
    }),

  updateModule: (courseId, moduleId, title) =>
    request(async () => {
      const course = await courses.find(courseId);
      return courses.patch(courseId, { modules: course.modules.map((m) => (m.id === moduleId ? { ...m, title } : m)) });
    }),

  removeModule: (courseId, moduleId) =>
    request(async () => {
      const course = await courses.find(courseId);
      const target = course.modules.find((m) => m.id === moduleId);
      if (target?.lessons.some((l) => l.status === "published")) {
        throw new RepositoryError("Modules with published lessons cannot be removed. Unpublish or remove the lessons first.", "validation");
      }
      return courses.patch(courseId, { modules: course.modules.filter((m) => m.id !== moduleId) });
    }),

  addLesson: (courseId, moduleId, lesson) =>
    request(async () => {
      const course = await courses.find(courseId);
      return courses.patch(courseId, {
        modules: mapLessons(course, (lessons, mId) => (mId === moduleId ? [...lessons, { ...lesson, id: createId("les") }] : lessons)),
      });
    }),

  updateLesson: (courseId, lessonId, patch) =>
    request(async () => {
      const course = await courses.find(courseId);
      return courses.patch(courseId, { modules: mapLessons(course, (lessons) => lessons.map((l) => (l.id === lessonId ? { ...l, ...patch } : l))) });
    }),

  removeLesson: (courseId, lessonId) =>
    request(async () => {
      const course = await courses.find(courseId);
      const lesson = findLesson(course, lessonId);
      if (lesson?.status === "published") throw new RepositoryError("Only draft lessons can be removed.", "validation");
      return courses.patch(courseId, { modules: mapLessons(course, (lessons) => lessons.filter((l) => l.id !== lessonId)) });
    }),

  moveLesson: (courseId, lessonId, direction) =>
    request(async () => {
      const course = await courses.find(courseId);
      return courses.patch(courseId, {
        modules: mapLessons(course, (lessons) => {
          const index = lessons.findIndex((l) => l.id === lessonId);
          const target = index + direction;
          if (index < 0 || target < 0 || target >= lessons.length) return lessons;
          const copy = [...lessons];
          [copy[index], copy[target]] = [copy[target]!, copy[index]!];
          return copy;
        }),
      });
    }),

  listAssessments: () => request(() => assessments.all()),

  createAssessment: (courseId, title) =>
    request(async () => {
      const course = await courses.find(courseId);
      if ((await assessments.all()).some((a) => a.courseId === courseId && a.kind === "final")) {
        throw new RepositoryError("This course already has a final test.", "conflict");
      }
      return createFinalTest(course, title);
    }),

  createModuleQuiz: (courseId, moduleId) =>
    request(async () => {
      const course = await courses.find(courseId);
      const mod = course.modules.find((m) => m.id === moduleId);
      if (!mod) throw new RepositoryError("Module not found.", "not-found");
      if ((await assessments.all()).some((a) => a.kind === "module" && a.courseId === courseId && a.moduleId === moduleId)) {
        throw new RepositoryError("This module already has a quiz.", "conflict");
      }
      return assessments.insert({ courseId, kind: "module", moduleId, title: `${mod.title} - Quiz`, passMark: 70, maxAttempts: 0, status: "published", questions: [] }, "a");
    }),

  updateAssessment: (id, patch) =>
    request(async () => {
      const current = await assessments.find(id);
      if (patch.passMark !== undefined) validatePassMark(patch.passMark);
      if (patch.maxAttempts !== undefined && current.kind === "final") validateMaxAttempts(patch.maxAttempts);
      if (patch.maxAttempts !== undefined && current.kind === "module" && patch.maxAttempts !== 0) {
        throw new RepositoryError("Module quizzes allow unlimited retries.", "validation");
      }
      const updated = await assessments.patch(id, patch);
      // The final test mirrors the course's competence settings, so keep the two in step.
      if (updated.kind === "final" && (patch.passMark !== undefined || patch.maxAttempts !== undefined)) {
        const course = await courses.find(updated.courseId);
        if (course.finalTestId === updated.id) {
          await courses.patch(course.id, { competence: { ...course.competence, passMark: updated.passMark, maxAttempts: updated.maxAttempts } });
        }
      }
      return updated;
    }),

  saveQuestion: (assessmentId, question) =>
    request(async () => {
      const assessment = await assessments.find(assessmentId);
      const exists = question.id && assessment.questions.some((q) => q.id === question.id);
      const questions = exists
        ? assessment.questions.map((q) => (q.id === question.id ? { ...q, ...question, id: q.id } : q))
        : [...assessment.questions, { ...question, id: createId("q") }];
      // A published course whose test was turned on later: its draft final test goes live
      // as soon as it has a question, so learners aren't left at a dead end.
      let status = assessment.status;
      if (assessment.kind === "final" && status === "draft" && questions.length > 0) {
        const course = (await courses.all()).find((c) => c.id === assessment.courseId);
        if (course?.status === "published" && course.competence.required && course.finalTestId === assessment.id) status = "published";
      }
      return assessments.patch(assessmentId, { questions, status });
    }),

  removeQuestion: (assessmentId, questionId) =>
    request(async () => {
      const assessment = await assessments.find(assessmentId);
      const questions = assessment.questions.filter((q) => q.id !== questionId);
      // A live final test or module quiz can't be emptied, or learners would hit a dead end.
      if (assessment.status === "published" && questions.length === 0 && assessment.questions.length > 0) {
        throw new RepositoryError("A live test needs at least one question.", "validation");
      }
      return assessments.patch(assessmentId, { questions });
    }),

  deleteAssessment: (id) =>
    request(async () => {
      const assessment = await assessments.find(id);
      if (assessment.kind === "final" && assessment.status !== "draft") throw new RepositoryError("Only draft assessments can be removed.", "validation");
      await assessments.remove(id);
      const course = (await courses.all()).find((c) => c.id === assessment.courseId);
      if (course?.finalTestId === id) await courses.patch(course.id, { finalTestId: null });
    }),

  listAssignments: () => request(() => assignments.all()),

  assignCourse: (courseId, userIds, dueDate, required) =>
    request(async () => {
      const existing = await assignments.all();
      const created = [];
      for (const userId of userIds) {
        if (existing.some((a) => a.courseId === courseId && a.userId === userId)) continue;
        created.push(await assignments.insert({ courseId, userId, assignedBy: getMockActor(), dueDate, required }, "la"));
      }
      await recordAudit("course.assigned", "Course", courseId, `Assigned course to ${created.length} employee(s)`);
      return created;
    }),

  removeAssignment: (id) => request(() => assignments.remove(id)),

  listProgress: () => request(() => progress.all()),

  completeLesson: (courseId, lessonId) =>
    request(async () => {
      const course = await courses.find(courseId);
      const lesson = findLesson(course, lessonId);
      if (!lesson) throw new RepositoryError("Lesson not found.", "not-found");
      if (lesson.type === "assessment") throw new RepositoryError("Assessments are completed by passing them.", "validation");
      const record = await upsertProgress(courseId, (p) => ({
        completedLessonIds: p.completedLessonIds.includes(lessonId) ? p.completedLessonIds : [...p.completedLessonIds, lessonId],
      }));
      return evaluateCompletion(course, record);
    }),

  submitAssessment: (assessmentId, answers) =>
    request(async () => {
      const assessment = await assessments.find(assessmentId);
      const course = await courses.find(assessment.courseId);
      const userId = getMockActor();
      const current = (await progress.all()).find((p) => p.courseId === course.id && p.userId === userId);
      const states = moduleStates(course, current, await assessments.all());
      const isFinal = assessment.kind === "final";

      if (!isTestUsable(assessment)) throw new RepositoryError(`This ${isFinal ? "test" : "quiz"} isn't ready yet.`, "validation");
      let competence: CompetenceRecord | null = null;
      if (isFinal) {
        if (!course.competence.required || course.finalTestId !== assessment.id) throw new RepositoryError("This course doesn't use a final test.", "validation");
        if (!finalTestUnlocked(states)) throw new RepositoryError("Complete every module before the final test.", "validation");
        await refreshExpiry();
        competence = await ensureRecord(course, userId);
        if (competence.status === "competent") throw new RepositoryError("You are already competent for this course.", "validation");
        if (competence.status === "completed" || competence.status === "not-started") {
          // Finished before the course needed a test: start a fresh set of attempts.
          competence = await competenceRecords.patch(competence.id, { status: "in-progress", attemptsAllowed: course.competence.maxAttempts, attemptsUsed: 0 });
        }
        if (competence.attemptsUsed >= competence.attemptsAllowed) {
          throw new RepositoryError(`You have used all ${competence.attemptsAllowed} attempts. A manager can grant more attempts.`, "validation");
        }
      } else {
        const state = states.find((s) => s.moduleId === assessment.moduleId);
        if (!state?.unlocked || !state.lessonsDone) throw new RepositoryError("Finish this module's lessons first.", "validation");
      }

      const correct = assessment.questions.filter((q, i) => answers[i] === q.correctIndex).length;
      const score = Math.round((correct / assessment.questions.length) * 100);
      const attempt = { id: createId("att"), assessmentId, submittedAt: nowIso(), score, passed: score >= assessment.passMark, answers };
      const record = await upsertProgress(course.id, (p) => ({ attempts: [...p.attempts, attempt] }));

      if (competence) {
        const used = competence.attemptsUsed + 1;
        if (attempt.passed) {
          await awardCompetence(course, competence, score, used);
          if (!record.completedAt) await progress.patch(record.id, { completedAt: nowIso() });
        } else {
          await recordFailedAttempt(course, competence, score, used);
        }
        return { ...attempt, revealAnswers: attempt.passed };
      }
      await evaluateCompletion(course, record);
      return { ...attempt, revealAnswers: true };
    }),

  listCompetence: () =>
    request(async () => {
      await refreshExpiry();
      const v = await viewer();
      const all = await competenceRecords.all();
      const managed = await managedLearners(v);
      return managed === null ? all : all.filter((r) => r.userId === v.userId || managed.has(r.userId));
    }),

  grantAttempts: (courseId, userId, extra, reason) =>
    request(async () => {
      const v = await viewer();
      if (!canManageCompetence(v)) throw new RepositoryError("You don't have permission to grant extra attempts.", "validation");
      const managed = await managedLearners(v);
      if (managed !== null && !managed.has(userId)) throw new RepositoryError("You can only grant extra attempts to people in your team.", "validation");
      if (!Number.isInteger(extra) || extra < 1 || extra > 5) throw new RepositoryError("Extra attempts must be between 1 and 5.", "validation");
      const why = reason.trim();
      if (why.length < 5) throw new RepositoryError("Give a reason of at least 5 characters.", "validation");
      await refreshExpiry();
      const record = await findRecord(userId, courseId);
      const eligible = !!record && (record.status === "not-yet-competent" || (record.status === "in-progress" && record.attemptsUsed > 0));
      if (!record || !eligible) {
        throw new RepositoryError("Extra attempts can only be granted to someone who has used final-test attempts and is not competent.", "validation");
      }
      const course = await courses.find(courseId);
      const updated = await competenceRecords.patch(record.id, {
        status: "in-progress",
        attemptsAllowed: record.attemptsAllowed + extra,
        history: [...record.history, { at: nowIso(), type: "attempts-granted", by: v.userId, detail: why, amount: extra }],
      });
      await recordAudit("learning.attempts-granted", "Course", courseId, `Granted ${extra} extra attempt(s) on ${course.title}: ${why}`);
      return updated;
    }),

  listSessions: () => request(() => sessions.all()),
  createSession: (input) => request(() => sessions.insert(input, "ts")),
  updateSession: (id, patch) => request(() => sessions.patch(id, patch)),
  deleteSession: (id) => request(() => sessions.remove(id)),
  setRegistration: (sessionId, registered) =>
    request(async () => {
      const session = await sessions.find(sessionId);
      const userId = getMockActor();
      const ids = session.registeredUserIds.filter((id) => id !== userId);
      if (registered) {
        if (ids.length >= session.capacity) throw new RepositoryError("This session is full.", "conflict");
        ids.push(userId);
      }
      return sessions.patch(sessionId, { registeredUserIds: ids });
    }),

  listCertifications: () => request(() => certifications.all()),
  createCertification: (input) => request(() => certifications.insert({ ...input, userId: getMockActor() }, "cert")),
  updateCertification: (id, patch) => request(() => certifications.patch(id, patch)),
  deleteCertification: (id) =>
    request(async () => {
      const cert = await certifications.find(id);
      if (cert.source === "internal") throw new RepositoryError("Certificates issued by HIMARK Learning cannot be deleted.", "validation");
      await certifications.remove(id);
    }),
};
