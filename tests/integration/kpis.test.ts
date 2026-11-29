import { beforeEach, describe, expect, it } from "vitest";
import { CURRENT_USER_ID } from "@/data/seeds";
import { agreementScore, performanceIndicators } from "@/features/kpis/services/kpi-logic";
import { database } from "@/lib/api/mock-adapters/database";
import { demoActAs, repositories, setSessionActor } from "@/lib/repositories";

const k = repositories.kpis;

beforeEach(async () => {
  setSessionActor(CURRENT_USER_ID);
  await database.reset();
});

const objectives = (weights: number[]) =>
  weights.map((weight, i) => ({ title: `Objective ${i + 1}`, description: "", focusArea: "Objectives" as const, weight, target: 10, unit: "items", criteria: "Counted at review" }));

describe("KPI agreement lifecycle", () => {
  it("requires weightings to total 100% before sending", async () => {
    const draft = (await k.listAgreements()).find((a) => a.employeeId === "u-zanele")!;
    await k.updateDraft(draft.id, { title: draft.title, periodStart: draft.periodStart, periodEnd: draft.periodEnd, objectives: objectives([50, 30]) });
    await expect(k.submitToEmployee(draft.id)).rejects.toThrow(/100%/);
    await k.updateDraft(draft.id, { title: draft.title, periodStart: draft.periodStart, periodEnd: draft.periodEnd, objectives: objectives([50, 50]) });
    expect((await k.submitToEmployee(draft.id)).status).toBe("pending-employee");
  });

  it("runs create → sign → countersign → progress → review → final assessment → completion", async () => {
    const draft = (await k.listAgreements()).find((a) => a.employeeId === "u-zanele")!;
    await k.submitToEmployee(draft.id);

    await expect(k.employeeSign(draft.id, "I accept")).rejects.toThrow(/employee named/);
    await expect(k.managerSign(draft.id, "approve")).rejects.toThrow(/stage/);
    const signed = await demoActAs("u-zanele", () => k.employeeSign(draft.id, "I accept"));
    expect(signed.status).toBe("pending-manager");
    expect(signed.attestations[0]).toMatchObject({ role: "employee", userId: "u-zanele", agreementVersion: 1, simulated: true });

    const active = await k.managerSign(draft.id, "I approve");
    expect(active.status).toBe("active");
    await expect(k.updateDraft(draft.id, { title: "x", periodStart: active.periodStart, periodEnd: active.periodEnd, objectives: objectives([100]) })).rejects.toThrow(/cannot be edited/);

    const obj = active.objectives[0]!;
    const progressed = await demoActAs("u-zanele", () => k.recordProgress(draft.id, obj.id, { value: obj.target, comment: "Done" }));
    expect(progressed.objectives[0]!.actual).toBe(obj.target);

    const ratings = active.objectives.map((o) => ({ objectiveId: o.id, rating: 4, comment: "" }));
    await k.addQuarterlyReview(draft.id, { quarter: "Q1", feedback: "Good start", ratings });
    await expect(k.addQuarterlyReview(draft.id, { quarter: "Q1", feedback: "again", ratings })).rejects.toThrow(/already/);

    await demoActAs("u-zanele", () => k.submitSelfAssessment(draft.id, { ratings, comment: "Strong year" }));
    await k.submitManagerAssessment(draft.id, { ratings: ratings.map((r) => ({ ...r, rating: 3 })), comment: "Meets expectations", overallRating: 3 });
    await k.acknowledgeFinal(draft.id, { intent: "Confirmed" });
    const done = await demoActAs("u-zanele", () => k.acknowledgeFinal(draft.id, { intent: "Acknowledged", disagreement: "I believe objective 1 deserves a 4." }));
    expect(done.status).toBe("completed");
    expect(done.finalAssessment?.disagreement).toContain("objective 1");
    expect(agreementScore(done)).toBeCloseTo(60);
    expect(performanceIndicators([done]).every((kpi) => kpi.userId === "u-zanele")).toBe(true);

    const hr = await k.resolveDispute(draft.id, "Discussed with employee; rating confirmed.");
    expect(hr.finalAssessment?.hrResolution).toContain("rating confirmed");
  });

  it("issues a new version when an amendment is answered", async () => {
    const pending = (await k.listAgreements()).find((a) => a.employeeId === "u-kagiso")!;
    expect(pending.status).toBe("amendment-requested");
    const resent = await k.submitToEmployee(pending.id, "CSAT weighting reduced");
    expect(resent).toMatchObject({ status: "pending-employee", version: 2 });
    expect(resent.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(resent.amendmentRequests.every((r) => r.resolvedAt)).toBe(true);
  });

  it("only deletes never-sent drafts and keeps signed records", async () => {
    const list = await k.listAgreements();
    const active = list.find((a) => a.status === "active" && a.managerId === CURRENT_USER_ID)!;
    await expect(k.withdraw(active.id, "mistake")).rejects.toThrow(/stage/);
    await k.deleteDraft(list.find((a) => a.employeeId === "u-zanele")!.id);
    expect((await k.listAgreements()).some((a) => a.employeeId === "u-zanele" && a.cycle === active.cycle)).toBe(false);
  });
});
