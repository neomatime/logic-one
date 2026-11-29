import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";

const aw = repositories.awards;
const ADMIN = "u-john"; // system administrator
const HR = "u-lerato"; // explore.awards
const EMPLOYEE = "u-naledi"; // employee, profile pp-naledi
const OTHER = "u-sipho";

beforeEach(async () => {
  setSessionActor("");
  await database.reset();
});

describe("Awards visibility", () => {
  it("hides drafts and archived awards from everyone but award administrators", async () => {
    const publicIds = (await aw.listAwards()).map((a) => a.id);
    expect(publicIds).not.toContain("aw-leadership");
    setSessionActor(HR);
    expect((await aw.listAwards()).map((a) => a.id)).toContain("aw-leadership");
  });

  it("shows announced winners to the public", async () => {
    const culture = (await aw.listAwards()).find((a) => a.id === "aw-culture-2025")!;
    expect(culture.winnerProfileId).toBe("pp-lerato");
  });

  it("keeps vote totals and other people's nominations private", async () => {
    setSessionActor(EMPLOYEE);
    await expect(aw.getTally("aw-delivery")).rejects.toThrow(/permission/);
    expect(await aw.listNominations("aw-delivery")).toEqual([]);
  });
});

describe("Nominations", () => {
  it("needs a signed-in employee and rejects self-nomination", async () => {
    await expect(aw.nominate("aw-innovation", { nomineeProfileId: "pp-thabo", reason: "x".repeat(40) })).rejects.toThrow(/Sign in/);
    setSessionActor(EMPLOYEE);
    await expect(aw.nominate("aw-innovation", { nomineeProfileId: "pp-naledi", reason: "x".repeat(40) })).rejects.toThrow(/yourself/);
  });

  it("creates a pending nomination that stays off the ballot until approved", async () => {
    setSessionActor(EMPLOYEE);
    const n = await aw.nominate("aw-innovation", { nomineeProfileId: "pp-thabo", reason: "Thabo automated the client data feed and saved hours every week." });
    expect(n.status).toBe("pending");
    expect((await aw.listNominations("aw-innovation")).map((x) => x.id)).toEqual([n.id]);
    await expect(aw.nominate("aw-innovation", { nomineeProfileId: "pp-thabo", reason: "A second nomination for the same person." })).rejects.toThrow(/already nominated/);

    setSessionActor(HR);
    await expect(aw.setAwardStage("aw-innovation", "voting")).rejects.toThrow(/Approve at least one/);
    await aw.reviewNomination(n.id, "approved");
    await aw.setAwardStage("aw-innovation", "voting");

    setSessionActor(OTHER);
    expect((await aw.getBallot("aw-innovation")).map((b) => b.nomineeProfileId)).toEqual(["pp-thabo"]);
  });

  it("refuses nominations when the award is not taking them", async () => {
    setSessionActor(EMPLOYEE);
    await expect(aw.nominate("aw-delivery", { nomineeProfileId: "pp-thabo", reason: "x".repeat(40) })).rejects.toThrow(/not open/);
  });
});

describe("Voting", () => {
  it("allows one vote per employee, which can be changed, and never for yourself", async () => {
    setSessionActor(EMPLOYEE);
    await expect(aw.castVote("aw-delivery", "pp-naledi")).rejects.toThrow(/yourself/);
    await aw.castVote("aw-delivery", "pp-thabo");
    await aw.castVote("aw-delivery", "pp-tumi");
    expect(await aw.getMyVote("aw-delivery")).toBe("pp-tumi");
    await expect(aw.castVote("aw-delivery", "pp-ruan")).rejects.toThrow(/approved nominees/); // pending nomination

    setSessionActor(HR);
    const tally = await aw.getTally("aw-delivery");
    expect(tally.reduce((s, t) => s + t.votes, 0)).toBe(6); // 5 seeded + 1
    expect(tally.find((t) => t.nomineeProfileId === "pp-tumi")?.votes).toBe(2);
  });

  it("announces a winner from the approved nominees", async () => {
    setSessionActor(HR);
    await expect(aw.announceWinner("aw-delivery", "pp-ruan", "")).rejects.toThrow(/approved nominee/);
    const a = await aw.announceWinner("aw-delivery", "pp-naledi", "For transforming shift handover.");
    expect(a.stage).toBe("announced");
    setSessionActor(OTHER);
    await expect(aw.castVote("aw-delivery", "pp-thabo")).rejects.toThrow(/not open/);
  });

  it("only award administrators manage awards", async () => {
    setSessionActor(EMPLOYEE);
    await expect(aw.setAwardStage("aw-leadership", "nominations")).rejects.toThrow(/permission/);
    await expect(aw.saveAward({ title: "Mine", category: "x", description: "y".repeat(30), criteria: [], image: { kind: "demo", seed: 1, alt: "" }, stage: "draft", audience: "public", order: 9 })).rejects.toThrow(/permission/);
  });
});

describe("Branding", () => {
  it("only configuration administrators can change logos", async () => {
    setSessionActor("u-megan"); // content administrator
    const { logo } = await repositories.explore.getConfig();
    await expect(repositories.explore.updateConfig({ logo: { ...logo, uploads: { markBlobId: "img-x" } } })).rejects.toThrow(/permission/);
    setSessionActor(ADMIN);
    const next = await repositories.explore.updateConfig({ logo: { ...logo, uploads: { markBlobId: "img-x", tintMark: false } } });
    expect(next.logo.uploads?.markBlobId).toBe("img-x");
  });
});
