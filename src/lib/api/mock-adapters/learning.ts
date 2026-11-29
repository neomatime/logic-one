import type { LearningRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import type { Course, ID, LearningProgress, Lesson } from "@/types/domain";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const courses = collection("courses");
const assessments = collection("assessments");
const assignments = collection("learningAssignments");
const progress = collection("learningProgress");
const sessions = collection("trainingSessions");
const certifications = collection("certifications");
const obligations = collection("obligations");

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

async function completeCourseIfDone(course: Course, record: LearningProgress): Promise<LearningProgress> {
  if (record.completedAt) return record;
  const required = requiredLessonIds(course);
  const done = required.every((id) => record.completedLessonIds.includes(id));
  if (!done) return record;
  const updated = await progress.patch(record.id, { completedAt: nowIso() });
  const userId = getMockActor();
  // Close any linked training obligations and issue an internal certificate.
  for (const o of (await obligations.all()).filter((o) => o.assigneeId === userId && o.linkedCourseId === course.id && o.status !== "completed" && o.status !== "withdrawn")) {
    await obligations.patch(o.id, { status: "completed", completedAt: nowIso() });
  }
  const already = (await certifications.all()).some((c) => c.userId === userId && c.courseId === course.id);
  if (!already) {
    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + 1);
    await certifications.insert(
      { userId, name: course.title, issuer: "HIMARK Learning", issuedAt: nowIso(), expiresAt: expires.toISOString(), credentialId: createId("HM").toUpperCase(), source: "internal", courseId: course.id },
      "cert",
    );
  }
  await recordAudit("course.completed", "Course", course.id, `Completed ${course.title}`);
  return updated;
}

export const mockLearningRepository: LearningRepository = {
  listCourses: () => request(() => courses.all()),

  createCourse: (input) =>
    request(async () => {
      const course = await courses.insert(
        { ...input, status: "draft", coverSeed: Math.floor(Math.random() * 1000), modules: [], ownerId: getMockActor() },
        "c",
      );
      await recordAudit("course.created", "Course", course.id, `Created course ${course.title}`);
      return course;
    }),

  updateCourse: (id, patch) =>
    request(async () => {
      const course = await courses.patch(id, patch);
      await recordAudit(patch.status === "archived" ? "course.archived" : "course.updated", "Course", id, `${patch.status === "archived" ? "Archived" : "Updated"} ${course.title}`);
      return course;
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
    request(() => assessments.insert({ courseId, title, passMark: 70, maxAttempts: 3, status: "draft", questions: [] }, "a")),

  updateAssessment: (id, patch) => request(() => assessments.patch(id, patch)),

  saveQuestion: (assessmentId, question) =>
    request(async () => {
      const assessment = await assessments.find(assessmentId);
      const exists = question.id && assessment.questions.some((q) => q.id === question.id);
      const questions = exists
        ? assessment.questions.map((q) => (q.id === question.id ? { ...q, ...question, id: q.id } : q))
        : [...assessment.questions, { ...question, id: createId("q") }];
      return assessments.patch(assessmentId, { questions });
    }),

  removeQuestion: (assessmentId, questionId) =>
    request(async () => {
      const assessment = await assessments.find(assessmentId);
      return assessments.patch(assessmentId, { questions: assessment.questions.filter((q) => q.id !== questionId) });
    }),

  deleteAssessment: (id) =>
    request(async () => {
      const assessment = await assessments.find(id);
      if (assessment.status !== "draft") throw new RepositoryError("Only draft assessments can be removed.", "validation");
      await assessments.remove(id);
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
      return completeCourseIfDone(course, record);
    }),

  submitAssessment: (assessmentId, answers) =>
    request(async () => {
      const assessment = await assessments.find(assessmentId);
      const course = await courses.find(assessment.courseId);
      const userId = getMockActor();
      const current = (await progress.all()).find((p) => p.courseId === course.id && p.userId === userId);
      const previous = current?.attempts.filter((a) => a.assessmentId === assessmentId) ?? [];
      if (previous.some((a) => a.passed)) throw new RepositoryError("You have already passed this assessment.", "validation");
      if (previous.length >= assessment.maxAttempts) {
        throw new RepositoryError(`You have used all ${assessment.maxAttempts} attempts. Ask your manager to reset this assessment.`, "validation");
      }
      const correct = assessment.questions.filter((q, i) => answers[i] === q.correctIndex).length;
      const score = assessment.questions.length === 0 ? 0 : Math.round((correct / assessment.questions.length) * 100);
      const attempt = { id: createId("att"), assessmentId, submittedAt: nowIso(), score, passed: score >= assessment.passMark, answers };
      const lesson = course.modules.flatMap((m) => m.lessons).find((l) => l.assessmentId === assessmentId);
      const record = await upsertProgress(course.id, (p) => ({
        attempts: [...p.attempts, attempt],
        completedLessonIds: attempt.passed && lesson && !p.completedLessonIds.includes(lesson.id) ? [...p.completedLessonIds, lesson.id] : p.completedLessonIds,
      }));
      await completeCourseIfDone(course, record);
      return attempt;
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
