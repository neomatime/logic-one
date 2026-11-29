/**
 * Awards: organisation-defined awards, employee nominations, admin review and private voting.
 *
 * Rules the backend must enforce (the mock adapter mirrors them for the demo):
 * - Only `explore.awards` holders create awards, change stages, review nominations, see tallies and announce winners.
 * - Nominating and voting need a signed-in employee; nobody may nominate or vote for themselves.
 * - Only approved nominees appear on the ballot. One vote per employee per award (it may be changed while voting is open).
 * - Votes are never exposed individually; administrators see anonymous totals only.
 */
import type { ID } from "@/types/domain";
import type { Award, AwardNomination, AwardStage, BallotEntry, NominationStatus, TallyEntry } from "@/types/explore";

export type AwardInput = Omit<Award, "id" | "createdAt" | "updatedAt" | "orgId" | "winnerProfileId" | "winnerCitation" | "announcedAt"> & { id?: ID };

export interface AwardsRepository {
  listAwards(): Promise<Award[]>;
  saveAward(input: AwardInput): Promise<Award>;
  setAwardStage(id: ID, stage: AwardStage): Promise<Award>;
  announceWinner(id: ID, nomineeProfileId: ID, citation: string): Promise<Award>;

  /** Administrators: every nomination. Employees: only the nominations they made. */
  listNominations(awardId: ID): Promise<AwardNomination[]>;
  nominate(awardId: ID, input: { nomineeProfileId: ID; reason: string }): Promise<AwardNomination>;
  reviewNomination(id: ID, status: Exclude<NominationStatus, "pending">, note?: string): Promise<AwardNomination>;

  getBallot(awardId: ID): Promise<BallotEntry[]>;
  /** The nominee the current employee voted for, if any. */
  getMyVote(awardId: ID): Promise<ID | null>;
  castVote(awardId: ID, nomineeProfileId: ID): Promise<void>;
  /** Anonymous totals for administrators. */
  getTally(awardId: ID): Promise<TallyEntry[]>;
}
