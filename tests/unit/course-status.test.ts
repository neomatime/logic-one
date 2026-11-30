import { describe, expect, it } from "vitest";
import { learnerStatus } from "@/features/learning/services/competence";
import { summariseCourse } from "@/features/learning/services/selectors";
import type { Assessment, CompetenceRecord, Course, LearningProgress } from "@/types/domain";

const at = "2026-11-01T10:00:00.000Z";
const now = new Date("2026-11-30T10:00:00.000Z");

function course(required: boolean): Course {
  return {
    id: "c-1",
    createdAt: at,
    updatedAt: at,
    title: "Course",
    summary: "",
    collection: "products",
    level: "Foundation",
    status: "published",
    coverSeed: 1,
    modules: [
      { id: "m1", title: "m1", lessons: [{ id: "l1", title: "l1", type: "reading", durationMinutes: 5, content: "", status: "published" }] },
      { id: "m2", title: "m2", lessons: [{ id: "l2", title: "l2", type: "reading", durationMinutes: 5, content: "", status: "published" }] },
    ],
    ownerId: "u-1",
    tags: [],
    competence: { required, passMark: 80, maxAttempts: 3, validityMonths: 12 },
    finalTestId: required ? "a-final" : null,
  };
}

function assessment(id: string, kind: Assessment["kind"], moduleId: string | null): Assessment {
  return {
    id,
    createdAt: at,
    updatedAt: at,
    courseId: "c-1",
    kind,
    moduleId,
    title: id,
    passMark: 80,
    maxAttempts: kind === "final" ? 3 : 0,
    status: "published",
    questions: [{ id: `${id}-q`, prompt: "Q", options: ["a", "b"], correctIndex: 0 }],
  };
}

const assessments = [assessment("a-final", "final", null), assessment("q1", "module", "m1")];

function progress(lessons: string[], passed: string[] = [], failed: string[] = []): LearningProgress {
  const attempt = (assessmentId: string, ok: boolean, i: number) => ({ id: `att-${assessmentId}-${ok}-${i}`, assessmentId, submittedAt: at, score: ok ? 100 : 0, passed: ok, answers: [0] });
  return {
    id: "p-1",
    createdAt: at,
    updatedAt: at,
    courseId: "c-1",
    userId: "u-1",
    completedLessonIds: lessons,
    attempts: [...failed.map((a, i) => attempt(a, false, i)), ...passed.map((a, i) => attempt(a, true, i))],
  };
}

function record(partial: Partial<CompetenceRecord>): CompetenceRecord {
  return {
    id: "cr-1",
    createdAt: at,
    updatedAt: at,
    userId: "u-1",
    courseId: "c-1",
    status: "in-progress",
    awardedAt: null,
    expiresAt: null,
    score: null,
    attemptsAllowed: 3,
    attemptsUsed: 0,
    history: [],
    ...partial,
  };
}

describe("learner status", () => {
  it("derives Not started and In progress from progress when there is no record", () => {
    expect(learnerStatus(course(true), undefined, undefined, assessments, now)).toBe("not-started");
    expect(learnerStatus(course(true), progress(["l1"]), undefined, assessments, now)).toBe("in-progress");
    expect(learnerStatus(course(true), progress([], [], ["q1"]), undefined, assessments, now)).toBe("in-progress");
  });

  it("does not call a required course completed until the final test is passed", () => {
    const allDone = progress(["l1", "l2"], ["q1"]);
    expect(learnerStatus(course(true), allDone, record({}), assessments, now)).toBe("in-progress");
    const summary = summariseCourse(course(true), allDone, { assessments, record: record({}), now });
    expect(summary.status).not.toBe("completed");
    expect(summary.competenceStatus).toBe("in-progress");
    expect(summary.percent).toBeLessThan(100);
    // 2 lessons + 1 module quiz done, final test outstanding.
    expect(summary.percent).toBe(75);
  });

  it("calls a required course completed only when competent", () => {
    const allDone = progress(["l1", "l2"], ["q1", "a-final"]);
    const competent = record({ status: "competent", expiresAt: "2027-11-01T10:00:00.000Z", attemptsUsed: 1 });
    expect(learnerStatus(course(true), allDone, competent, assessments, now)).toBe("competent");
    expect(summariseCourse(course(true), allDone, { assessments, record: competent, now })).toMatchObject({ status: "completed", percent: 100 });
  });

  it("an expired learner with a passed attempt on file is not completed and the final test does not count", () => {
    const allDone = progress(["l1", "l2"], ["q1", "a-final"]);
    const expired = record({ status: "expired", expiresAt: "2026-11-02T10:00:00.000Z" });
    expect(learnerStatus(course(true), allDone, expired, assessments, now)).toBe("expired");
    const summary = summariseCourse(course(true), allDone, { assessments, record: expired, now });
    expect(summary.status).toBe("in-progress");
    expect(summary.percent).toBe(75);
  });

  it("keeps Not yet competent from the record", () => {
    const nyc = record({ status: "not-yet-competent", attemptsUsed: 3 });
    expect(learnerStatus(course(true), progress(["l1", "l2"], ["q1"]), nyc, assessments, now)).toBe("not-yet-competent");
  });

  it("completes a course without a test only when every module, quiz included, is done", () => {
    const quizzes = [assessment("q1", "module", "m1")];
    expect(learnerStatus(course(false), progress(["l1", "l2"]), undefined, quizzes, now)).toBe("in-progress");
    expect(learnerStatus(course(false), progress(["l1", "l2"], ["q1"]), undefined, quizzes, now)).toBe("completed");
    expect(summariseCourse(course(false), progress(["l1", "l2"]), { assessments: quizzes, now })).toMatchObject({ status: "in-progress", percent: 67 });
    expect(summariseCourse(course(false), progress(["l1", "l2"], ["q1"]), { assessments: quizzes, now })).toMatchObject({ status: "completed", percent: 100 });
  });
});
