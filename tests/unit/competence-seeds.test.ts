import { describe, expect, it } from "vitest";
import { createSeedData } from "@/data/seeds";
import { addMonths } from "@/features/learning/services/competence";

const seed = createSeedData(new Date(2026, 10, 29, 10));

describe("course competence seeds", () => {
  it("gives every course a competence policy and a final test", () => {
    expect(seed.courses.length).toBeGreaterThan(0);
    for (const course of seed.courses) {
      expect(course.competence).toEqual({ required: true, passMark: 70, maxAttempts: 3, validityMonths: 12 });
      expect(course.finalTestId).toBe(`a-${course.id}`);
    }
  });

  it("no longer seeds assessment lessons", () => {
    for (const course of seed.courses) {
      for (const lesson of course.modules.flatMap((m) => m.lessons)) {
        expect(lesson.type).not.toBe("assessment");
      }
    }
  });

  it("marks final tests as final with no module", () => {
    const finals = seed.assessments.filter((a) => a.id.startsWith("a-"));
    expect(finals.length).toBe(seed.courses.length);
    for (const a of finals) {
      expect(a.kind).toBe("final");
      expect(a.moduleId).toBeNull();
    }
  });

  it("seeds a module quiz for every LOGIC ONE module", () => {
    const course = seed.courses.find((c) => c.id === "c-logic-one")!;
    const quizzes = seed.assessments.filter((a) => a.courseId === "c-logic-one" && a.kind === "module");
    expect(quizzes).toHaveLength(course.modules.length);
    for (const module of course.modules) {
      const quiz = quizzes.find((q) => q.moduleId === module.id);
      expect(quiz).toBeDefined();
      expect(quiz!.passMark).toBe(70);
      expect(quiz!.questions.length).toBeGreaterThanOrEqual(2);
      for (const q of quiz!.questions) {
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.options.length).toBeLessThanOrEqual(5);
      }
    }
  });

  it("records John's InfoSec competence for 12 months", () => {
    const record = seed.competenceRecords.find((r) => r.userId === "u-john" && r.courseId === "c-infosec");
    expect(record).toBeDefined();
    expect(record!.status).toBe("competent");
    expect(record!.awardedAt).not.toBeNull();
    expect(record!.expiresAt).toBe(addMonths(record!.awardedAt!, 12));
    const awarded = new Date(record!.awardedAt!);
    const expires = new Date(record!.expiresAt!);
    expect(expires.getUTCFullYear() * 12 + expires.getUTCMonth() - (awarded.getUTCFullYear() * 12 + awarded.getUTCMonth())).toBe(12);
    expect(record!.history[0]!.type).toBe("awarded");
  });

  it("drops the legacy -assessment lesson ids from progress", () => {
    for (const p of seed.learningProgress) {
      expect(p.completedLessonIds.some((id) => id.endsWith("-assessment"))).toBe(false);
    }
  });
});

describe("addMonths", () => {
  it("adds calendar months and clamps to month end", () => {
    expect(addMonths("2026-01-15T10:00:00.000Z", 12)).toBe("2027-01-15T10:00:00.000Z");
    expect(addMonths("2026-01-31T10:00:00.000Z", 1)).toBe("2026-02-28T10:00:00.000Z");
  });
});
