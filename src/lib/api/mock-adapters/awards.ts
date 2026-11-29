import { DEMO_ORG_ID } from "@/data/seeds/explore-organisation";
import type { AwardsRepository } from "@/lib/api/contracts/awards";
import type { Award, AwardStage, PeopleProfile } from "@/types/explore";
import { sectionOpen, viewer, type Viewer } from "./explore";
import { collection, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const awards = collection("awards");
const nominations = collection("awardNominations");
const votes = collection("awardVotes");
const people = collection("peopleProfiles");

const STAGE_LABEL: Record<AwardStage, string> = {
  draft: "draft",
  nominations: "nominations open",
  voting: "voting open",
  announced: "winner announced",
  archived: "archived",
};

/** Allowed stage changes. Announcing a winner is a separate, explicit action. */
const NEXT_STAGES: Record<AwardStage, AwardStage[]> = {
  draft: ["nominations", "archived"],
  nominations: ["draft", "voting", "archived"],
  voting: ["nominations", "archived"],
  announced: ["archived"],
  archived: ["draft"],
};

function admin(v: Viewer) {
  return v.signedIn && v.can("explore.awards");
}

function requireAdmin(v: Viewer) {
  if (!admin(v)) throw new RepositoryError("You do not have permission to manage awards.", "validation");
}

function requireEmployee(v: Viewer, action: string) {
  if (!v.signedIn || !v.userId) throw new RepositoryError(`Sign in as an employee to ${action}.`, "validation");
}

async function findAward(id: string) {
  const a = (await awards.all()).find((x) => x.id === id && x.orgId === DEMO_ORG_ID);
  if (!a) throw new RepositoryError("This award no longer exists.", "not-found");
  return a;
}

/** Profiles an employee may nominate: published and visible to employees. */
async function nomineeProfile(id: string): Promise<PeopleProfile> {
  const p = (await people.all()).find((x) => x.id === id && x.status === "published" && x.visibleToEmployees);
  if (!p) throw new RepositoryError("Choose a colleague from the directory.", "validation");
  return p;
}

function isSelf(profile: PeopleProfile, v: Viewer) {
  return !!profile.userId && profile.userId === v.userId;
}

async function approvedNomineeIds(awardId: string) {
  return new Set((await nominations.all()).filter((n) => n.awardId === awardId && n.status === "approved").map((n) => n.nomineeProfileId));
}

/** Award as this viewer may see it: winners only when their profile is visible to the viewer. */
async function forViewer(a: Award, v: Viewer): Promise<Award> {
  if (!a.winnerProfileId) return a;
  const p = (await people.all()).find((x) => x.id === a.winnerProfileId && x.status === "published");
  const visible = p && (v.signedIn ? p.visibleToEmployees : p.visibleToPublic);
  return visible ? a : { ...a, winnerProfileId: null };
}

export const mockAwardsRepository: AwardsRepository = {
  listAwards: () =>
    request(async () => {
      const v = await viewer();
      const all = (await awards.all()).filter((a) => a.orgId === DEMO_ORG_ID);
      if (admin(v)) return all;
      if (!(await sectionOpen("awards", v))) return [];
      const shown = all.filter((a) => a.stage !== "draft" && a.stage !== "archived" && (a.audience === "public" || v.signedIn));
      return Promise.all(shown.map((a) => forViewer(a, v)));
    }),

  saveAward: (input) =>
    request(async () => {
      const v = await viewer();
      requireAdmin(v);
      const { id, ...rest } = input;
      const saved = id ? await awards.patch(id, rest) : await awards.insert({ ...rest, orgId: DEMO_ORG_ID, winnerProfileId: null, winnerCitation: null, announcedAt: null }, "aw");
      await recordAudit(id ? "awards.update" : "awards.create", "Award", saved.id, saved.title);
      return saved;
    }),

  setAwardStage: (id, stage) =>
    request(async () => {
      const v = await viewer();
      requireAdmin(v);
      const a = await findAward(id);
      if (!NEXT_STAGES[a.stage].includes(stage)) throw new RepositoryError(`An award that is ${STAGE_LABEL[a.stage]} cannot move to ${STAGE_LABEL[stage]}.`, "conflict");
      if (stage === "voting" && (await approvedNomineeIds(id)).size === 0) throw new RepositoryError("Approve at least one nomination before opening voting.", "conflict");
      const next = await awards.patch(id, { stage, ...(stage === "draft" ? { winnerProfileId: null, winnerCitation: null, announcedAt: null } : {}) });
      await recordAudit("awards.stage", "Award", id, `${a.title}: ${STAGE_LABEL[stage]}`);
      return next;
    }),

  announceWinner: (id, nomineeProfileId, citation) =>
    request(async () => {
      const v = await viewer();
      requireAdmin(v);
      const a = await findAward(id);
      if (a.stage !== "voting") throw new RepositoryError("Winners are announced when voting closes.", "conflict");
      if (!(await approvedNomineeIds(id)).has(nomineeProfileId)) throw new RepositoryError("The winner must be an approved nominee.", "validation");
      const next = await awards.patch(id, { stage: "announced", winnerProfileId: nomineeProfileId, winnerCitation: citation.trim() || null, announcedAt: nowIso() });
      await recordAudit("awards.announce", "Award", id, `Winner announced for ${a.title}`);
      return next;
    }),

  listNominations: (awardId) =>
    request(async () => {
      const v = await viewer();
      const list = (await nominations.all()).filter((n) => n.awardId === awardId);
      if (admin(v)) return list;
      if (!v.userId) return [];
      return list.filter((n) => n.nominatorUserId === v.userId);
    }),

  nominate: (awardId, input) =>
    request(async () => {
      const v = await viewer();
      requireEmployee(v, "nominate a colleague");
      const a = await findAward(awardId);
      if (a.stage !== "nominations") throw new RepositoryError("Nominations are not open for this award.", "conflict");
      const nominee = await nomineeProfile(input.nomineeProfileId);
      if (isSelf(nominee, v)) throw new RepositoryError("You cannot nominate yourself.", "validation");
      if (input.reason.trim().length < 30) throw new RepositoryError("Tell us why in at least 30 characters.", "validation");
      const existing = (await nominations.all()).find((n) => n.awardId === awardId && n.nomineeProfileId === nominee.id && n.nominatorUserId === v.userId);
      if (existing) throw new RepositoryError(`You have already nominated ${nominee.name} for this award.`, "conflict");
      const n = await nominations.insert({ orgId: DEMO_ORG_ID, awardId, nomineeProfileId: nominee.id, nominatorUserId: v.userId!, reason: input.reason.trim(), status: "pending", reviewNote: null }, "nom");
      await recordAudit("awards.nominate", "AwardNomination", n.id, `Nomination for ${a.title}`);
      return n;
    }),

  reviewNomination: (id, status, note) =>
    request(async () => {
      const v = await viewer();
      requireAdmin(v);
      const n = (await nominations.all()).find((x) => x.id === id);
      if (!n) throw new RepositoryError("This nomination no longer exists.", "not-found");
      const a = await findAward(n.awardId);
      if (a.stage === "announced" || a.stage === "archived") throw new RepositoryError("This award is closed.", "conflict");
      const next = await nominations.patch(id, { status, reviewNote: note?.trim() || null });
      await recordAudit("awards.review", "AwardNomination", id, `Nomination ${status}`);
      return next;
    }),

  getBallot: (awardId) =>
    request(async () => {
      const v = await viewer();
      requireEmployee(v, "see the ballot");
      const a = await findAward(awardId);
      if (a.stage !== "voting") return [];
      const approved = (await nominations.all()).filter((n) => n.awardId === awardId && n.status === "approved");
      const byNominee = new Map<string, string[]>();
      // Reasons are shown without the nominator's name.
      for (const n of approved) byNominee.set(n.nomineeProfileId, [...(byNominee.get(n.nomineeProfileId) ?? []), n.reason]);
      return [...byNominee].map(([nomineeProfileId, reasons]) => ({ nomineeProfileId, reasons }));
    }),

  getMyVote: (awardId) =>
    request(async () => {
      const v = await viewer();
      if (!v.userId) return null;
      return (await votes.all()).find((x) => x.awardId === awardId && x.voterUserId === v.userId)?.nomineeProfileId ?? null;
    }),

  castVote: (awardId, nomineeProfileId) =>
    request(async () => {
      const v = await viewer();
      requireEmployee(v, "vote");
      const a = await findAward(awardId);
      if (a.stage !== "voting") throw new RepositoryError("Voting is not open for this award.", "conflict");
      if (!(await approvedNomineeIds(awardId)).has(nomineeProfileId)) throw new RepositoryError("Choose one of the approved nominees.", "validation");
      const nominee = (await people.all()).find((p) => p.id === nomineeProfileId);
      if (nominee && isSelf(nominee, v)) throw new RepositoryError("You cannot vote for yourself.", "validation");
      const mine = (await votes.all()).find((x) => x.awardId === awardId && x.voterUserId === v.userId);
      if (mine) await votes.patch(mine.id, { nomineeProfileId });
      else await votes.insert({ orgId: DEMO_ORG_ID, awardId, nomineeProfileId, voterUserId: v.userId! }, "vote");
      // The audit entry records that a vote happened, never who it was for.
      await recordAudit("awards.vote", "Award", awardId, mine ? "Vote changed" : "Vote cast");
    }),

  getTally: (awardId) =>
    request(async () => {
      const v = await viewer();
      requireAdmin(v);
      const counts = new Map<string, number>();
      for (const id of await approvedNomineeIds(awardId)) counts.set(id, 0);
      for (const x of (await votes.all()).filter((x) => x.awardId === awardId)) counts.set(x.nomineeProfileId, (counts.get(x.nomineeProfileId) ?? 0) + 1);
      return [...counts].map(([nomineeProfileId, n]) => ({ nomineeProfileId, votes: n })).sort((a, b) => b.votes - a.votes);
    }),
};
