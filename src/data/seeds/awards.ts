import type { Award, AwardNomination, AwardVote } from "@/types/explore";
import { stamp, type SeedClock } from "../factories";
import { DEMO_ORG_ID } from "./explore-organisation";

/**
 * Demo awards: one at each stage so every part of the flow can be tried.
 * All names are fictional; organisations create their own awards in Explore → Awards.
 */
export function seedAwards(clock: SeedClock) {
  const award = (id: string, title: string, category: string, description: string, criteria: string[], stage: Award["stage"], opts: Partial<Award> & { seed: number; order: number }): Award => ({
    id,
    orgId: DEMO_ORG_ID,
    title,
    category,
    description,
    criteria,
    image: { kind: "demo", seed: opts.seed, alt: `${title} artwork` },
    stage,
    nominationsClose: opts.nominationsClose ?? null,
    votingCloses: opts.votingCloses ?? null,
    audience: opts.audience ?? "public",
    winnerProfileId: opts.winnerProfileId ?? null,
    winnerCitation: opts.winnerCitation ?? null,
    announcedAt: opts.announcedAt ?? null,
    order: opts.order,
    ...stamp(clock, 40),
  });

  const awards: Award[] = [
    award("aw-delivery", "Excellence in Delivery 2026", "Delivery", "Recognises a colleague whose delivery made a measurable difference for a client this year.", ["Delivered outstanding results for a client", "Raised the standard of how we deliver", "Lifted the people around them"], "voting", { seed: 701, order: 1, votingCloses: clock.iso(9, 17) }),
    award("aw-innovation", "Innovation Award 2026", "Innovation", "For the person who found a better way — a new tool, method or idea that changed how we work.", ["A new idea put into practice", "Clear benefit to clients or colleagues", "Shared so others could use it"], "nominations", { seed: 712, order: 2, nominationsClose: clock.iso(14, 17) }),
    award("aw-community", "Community Impact Award 2026", "Community", "Celebrates colleagues who make a difference in the communities around our sites and offices.", ["Sustained community involvement", "Positive, lasting impact"], "nominations", { seed: 723, order: 3, nominationsClose: clock.iso(21, 17) }),
    award("aw-culture-2025", "Culture Champion 2025", "Culture", "Honours the colleague who best lived our values and made HIMARK a better place to work.", ["Lives our values every day", "Makes others feel welcome and supported"], "announced", { seed: 734, order: 4, winnerProfileId: "pp-lerato", winnerCitation: "For building our mentoring circles and making every new joiner feel at home.", announcedAt: clock.iso(-60, 10) }),
    award("aw-leadership", "Leadership Award 2026", "Leadership", "For a leader who grew their people and their team's results.", ["Developed the people in their team", "Led through change with clarity"], "draft", { seed: 745, order: 5 }),
  ];

  const nomination = (id: string, awardId: string, nomineeProfileId: string, nominatorUserId: string, reason: string, status: AwardNomination["status"], daysAgo: number): AwardNomination => ({
    id,
    orgId: DEMO_ORG_ID,
    awardId,
    nomineeProfileId,
    nominatorUserId,
    reason,
    status,
    reviewNote: null,
    ...stamp(clock, daysAgo),
  });

  const nominations: AwardNomination[] = [
    nomination("nom-1", "aw-delivery", "pp-naledi", "u-sipho", "Naledi redesigned shift handover at two mining sites and cut delays dramatically — the client asked for her by name on the next phase.", "approved", 20),
    nomination("nom-2", "aw-delivery", "pp-tumi", "u-zanele", "Tumi kept a difficult engagement on track through a change of client leadership and still delivered early.", "approved", 19),
    nomination("nom-3", "aw-delivery", "pp-thabo", "u-ruan", "Thabo built the VESPER integration that let phase 2 go live without a single day of downtime.", "approved", 18),
    nomination("nom-4", "aw-delivery", "pp-naledi", "u-palesa", "Naledi trains our field teams patiently and the improvements stick long after she leaves site.", "approved", 17),
    nomination("nom-5", "aw-delivery", "pp-ruan", "u-thabo", "Ruan's production reporting pipeline gave the client data they had never had before.", "pending", 3),
    nomination("nom-6", "aw-innovation", "pp-anele", "u-megan", "Anele's usability studies reshaped the LOGIC ONE learning experience.", "pending", 2),
  ];

  const vote = (id: string, nomineeProfileId: string, voterUserId: string): AwardVote => ({ id, orgId: DEMO_ORG_ID, awardId: "aw-delivery", nomineeProfileId, voterUserId, ...stamp(clock, 5) });
  const votes: AwardVote[] = [
    vote("vote-1", "pp-naledi", "u-sipho"),
    vote("vote-2", "pp-naledi", "u-palesa"),
    vote("vote-3", "pp-tumi", "u-zanele"),
    vote("vote-4", "pp-thabo", "u-ruan"),
    vote("vote-5", "pp-naledi", "u-kagiso"),
  ];

  return { awards, awardNominations: nominations, awardVotes: votes };
}
