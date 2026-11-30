import { beforeEach, describe, expect, it } from "vitest";
import { performanceIndicators } from "@/features/kpis/services/kpi-logic";
import { competenceLearnerIds, competenceScope } from "@/features/learning/services/competence";
import { competenceContext, summariseCourse } from "@/features/learning/services/selectors";
import { individualScores, learningCompetence, teamMetrics, type PerformanceBundle } from "@/features/performance/services/metrics";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";
import type { Assessment, Permission } from "@/types/domain";

const r = repositories.learning;
const AUTHOR = "u-john";
const HR = "u-lerato";
const VIEWER = "u-naledi"; // an employee: competence scope "none"
const LEARNER = "u-sipho";

const right = (a: Assessment) => a.questions.map((q) => q.correctIndex);

/** The performance bundle as `viewer` would load it, with their competence scope. */
async function bundleFor(viewer: string): Promise<PerformanceBundle> {
  setSessionActor(viewer);
  const users = await database.read("users");
  const roles = await database.read("roles");
  const permissions = new Set<Permission>(roles.find((role) => role.key === users.find((u) => u.id === viewer)?.roleKey)?.permissions ?? []);
  const agreements = await database.read("kpiAgreements");
  return {
    users,
    kpis: performanceIndicators(agreements),
    agreements,
    reviews: await database.read("reviews"),
    plans: await database.read("developmentPlans"),
    training: await database.read("externalTraining"),
    courses: await r.listCourses(),
    assignments: await r.listAssignments(),
    progress: await r.listProgress(),
    assessments: await r.listAssessments(),
    competence: await r.listCompetence(),
    competenceLearnerIds: competenceLearnerIds(competenceScope((p) => permissions.has(p)), viewer, users),
    obligations: await database.read("obligations"),
    snapshots: await database.read("snapshots"),
    certifications: await database.read("certifications"),
    organisation: (await database.read("organisation"))[0]!,
  };
}

beforeEach(async () => {
  setSessionActor(AUTHOR);
  await database.reset();
});

describe("performance learning metrics for a viewer without the 'all' competence scope", () => {
  it("counts a competent learner outside the viewer's scope as completed", async () => {
    const created = await r.createCourse({ title: "Gas Detection", summary: "", collection: "foundations", level: "Foundation", tags: [], competence: { required: true, passMark: 80, maxAttempts: 3, validityMonths: 12 } });
    const withModule = await r.addModule(created.id, "Detectors");
    await r.addLesson(created.id, withModule.modules[0]!.id, { title: "Bump test", type: "reading", durationMinutes: 5, content: "Read me", status: "published" });
    await r.saveQuestion(created.finalTestId!, { prompt: "Bump test daily?", options: ["Yes", "No"], correctIndex: 0 });
    const course = await r.updateCourse(created.id, { status: "published" });
    await r.assignCourse(course.id, [LEARNER], null, true);

    setSessionActor(LEARNER);
    await r.completeLesson(course.id, course.modules[0]!.lessons[0]!.id);
    const final = (await r.listAssessments()).find((a) => a.id === course.finalTestId)!;
    expect(await r.submitAssessment(final.id, right(final))).toMatchObject({ passed: true });

    const asViewer = await bundleFor(VIEWER);
    expect(asViewer.competenceLearnerIds).toEqual(new Set([VIEWER]));
    expect(asViewer.competence.some((x) => x.userId === LEARNER)).toBe(false); // listCompetence is not widened

    const progress = asViewer.progress.find((p) => p.userId === LEARNER && p.courseId === course.id);
    const summary = summariseCourse(course, progress, competenceContext(LEARNER, course, learningCompetence(asViewer)));
    expect(summary).toMatchObject({ status: "completed", percent: 100 });

    // The viewer's numbers match those of someone who can see every record.
    const asHr = await bundleFor(HR);
    expect(asHr.competence.some((x) => x.userId === LEARNER && x.courseId === course.id && x.status === "competent")).toBe(true);
    const viewerMetrics = teamMetrics(asViewer);
    const hrMetrics = teamMetrics(asHr);
    expect(viewerMetrics.learning).toEqual(hrMetrics.learning);
    const score = (b: PerformanceBundle) => individualScores(b).find((s) => s.user.id === LEARNER)!.learning;
    expect(score(asViewer)).toBe(score(asHr));
  });
});
