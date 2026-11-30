import { describe, expect, it } from "vitest";
import { competenceLearnerIds, competenceScope, learnerStatus } from "@/features/learning/services/competence";
import { competenceContext, summariseCourse, teamLearningStats, topLearningAreas, userLearningScore } from "@/features/learning/services/selectors";
import type { Assessment, CompetenceRecord, Course, LearningAssignment, LearningProgress, Permission } from "@/types/domain";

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

describe("learning metrics follow competence", () => {
  const assignment = (userId: string): LearningAssignment => ({ id: `as-${userId}`, createdAt: at, updatedAt: at, userId, courseId: "c-1", assignedBy: "u-admin", dueDate: null, required: true });
  const allDone = (userId: string): LearningProgress => ({ ...progress(["l1", "l2"], ["q1"]), id: `p-${userId}`, userId });
  const data = (records: CompetenceRecord[]) => ({ assessments, competence: records, now });

  it("does not count a required course as completed before the final test is passed", () => {
    const assignments = [assignment("u-1"), assignment("u-2")];
    const progresses = [allDone("u-1"), allDone("u-2")];
    const records = [record({ userId: "u-1" }), record({ id: "cr-2", userId: "u-2" })];

    const stats = teamLearningStats([course(true)], assignments, progresses, data(records));
    expect(stats).toMatchObject({ completed: 0, inProgress: 2, total: 2, completionRate: 0 });
    expect(userLearningScore("u-1", [course(true)], assignments, progresses, data(records))).toBe(75);
    expect(topLearningAreas([course(true)], assignments, progresses, 5, data(records))).toEqual([{ label: "Course", value: 75, learners: 2 }]);

    const competent = [record({ userId: "u-1", status: "competent", expiresAt: "2027-11-01T10:00:00.000Z" }), records[1]!];
    expect(teamLearningStats([course(true)], assignments, progresses, data(competent))).toMatchObject({ completed: 1, inProgress: 1 });
  });
});

describe("competence scope", () => {
  const can = (...granted: Permission[]) => (p: Permission) => granted.includes(p);
  it("gives authors, HR and system admins everyone, managers their team, others nobody", () => {
    expect(competenceScope(can("learning.author"))).toBe("all");
    expect(competenceScope(can("learning.assign", "people.manage"))).toBe("all");
    expect(competenceScope(can("settings.manage"))).toBe("all");
    expect(competenceScope(can("learning.assign"))).toBe("team");
    expect(competenceScope(can())).toBe("none");
  });
});

describe("final step of a course that needs a test", () => {
  const allDone = progress(["l1", "l2"], ["q1"]);
  const unusable = (patch: Partial<Assessment>) => [{ ...assessments[0]!, ...patch }, assessments[1]!];

  it("never reads 100% while the final test is unusable", () => {
    for (const tests of [unusable({ status: "draft" }), unusable({ questions: [] }), [assessments[1]!]]) {
      const summary = summariseCourse(course(true), allDone, { assessments: tests, record: record({}), now });
      expect(summary).toMatchObject({ status: "in-progress", total: 4, completed: 3, percent: 75 });
    }
    expect(summariseCourse({ ...course(true), finalTestId: null }, allDone, { assessments, record: record({}), now }).percent).toBe(75);
  });

  it("counts the final step once the learner is competent or completed", () => {
    const tests = unusable({ status: "draft" });
    expect(summariseCourse(course(true), allDone, { assessments: tests, record: record({ status: "completed" }), now })).toMatchObject({ status: "completed", percent: 100 });
  });
});

describe("learners outside the viewer's competence scope", () => {
  const users = [{ id: "u-mgr" }, { id: "u-rep", managerId: "u-mgr" }, { id: "u-other", managerId: "u-x" }];

  it("lists the learner ids each scope can load", () => {
    expect(competenceLearnerIds("all", "u-mgr", users)).toBeUndefined();
    expect([...competenceLearnerIds("team", "u-mgr", users)!].sort()).toEqual(["u-mgr", "u-rep"]);
    expect([...competenceLearnerIds("none", "u-rep", users)!]).toEqual(["u-rep"]);
  });

  it("reads a hidden learner from progress: completed only with completedAt", () => {
    const data = { assessments, competence: [], now, learnerIds: new Set(["u-viewer"]) };
    const ctx = competenceContext("u-1", course(true), data)!;
    expect(ctx.recordHidden).toBe(true);
    const finished = { ...progress(["l1", "l2"], ["q1", "a-final"]), completedAt: at };
    expect(summariseCourse(course(true), finished, ctx)).toMatchObject({ status: "completed", competenceStatus: "completed", percent: 100 });
    expect(summariseCourse(course(true), progress(["l1"]), ctx)).toMatchObject({ status: "in-progress" });
    expect(summariseCourse(course(true), undefined, ctx)).toMatchObject({ status: "not-started" });
  });
});
