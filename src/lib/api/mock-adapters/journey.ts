import type { JourneyRepository, SharedJourney } from "@/lib/api/contracts/journey";
import { createId } from "@/lib/utils";
import type { ID, JourneyItem, JourneyProfile, PortfolioEntry } from "@/types/domain";
import { database } from "./database";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const profiles = collection("journeyProfiles");
const items = collection("journeyItems");
const areas = collection("developmentAreas");
const portfolio = collection("portfolioEntries");
const employment = collection("employmentRecords");
const achievements = collection("workAchievements");
const users = collection("users");

const PRIVATE = { vision: false, roadmap: false, portfolio: false, achievements: false };
const MAX_EVIDENCE = 10 * 1024 * 1024;
const EVIDENCE_TYPES = /^(application\/pdf|image\/|application\/vnd\.openxmlformats-officedocument\.|application\/msword|application\/vnd\.ms-excel|text\/plain)/;

function me(): ID {
  const id = getMockActor();
  if (!id) throw new RepositoryError("Sign in to use My Journey.", "validation");
  return id;
}

/** Owner check for every change: employees only ever change their own records. */
async function own<T extends { userId: ID }>(record: T): Promise<T> {
  if (record.userId !== me()) throw new RepositoryError("You can only change your own journey.", "validation");
  return record;
}

function required(value: string | null | undefined, message: string) {
  if (!value?.trim()) throw new RepositoryError(message, "validation");
}

function validDate(value: string, message: string) {
  if (!value || Number.isNaN(new Date(value).getTime())) throw new RepositoryError(message, "validation");
}

async function profileFor(userId: ID): Promise<JourneyProfile | undefined> {
  return (await profiles.all()).find((p) => p.userId === userId);
}

export const mockJourneyRepository: JourneyRepository = {
  getProfile: () =>
    request(async () => {
      const userId = me();
      return (await profileFor(userId)) ?? profiles.insert({ userId, vision: "", visionUpdatedAt: null, roadmapSummary: "", nextRole: null, mentorUserId: null, sharing: PRIVATE }, "jp");
    }),
  updateProfile: (patch) =>
    request(async () => {
      const current = await mockJourneyRepository.getProfile();
      if (patch.nextRole) {
        required(patch.nextRole.title, "Name the role you are working towards.");
        if (patch.nextRole.targetDate) validDate(patch.nextRole.targetDate, "Enter a valid target date.");
      }
      if (patch.mentorUserId && patch.mentorUserId === current.userId) throw new RepositoryError("Choose a colleague as your mentor.", "validation");
      const next = await profiles.patch(current.id, { ...patch, ...("vision" in patch ? { visionUpdatedAt: nowIso() } : {}) });
      if ("sharing" in patch) await recordAudit("journey.sharing", "JourneyProfile", current.id, "Updated what is shared with their manager");
      return next;
    }),

  listItems: () => request(async () => (await items.all()).filter((i) => i.userId === me())),
  saveItem: (input) =>
    request(async () => {
      required(input.title, "Give it a title.");
      validDate(input.targetDate, "Choose a date.");
      const completedAt = input.status === "completed" ? (input.completedAt ?? nowIso()) : null;
      if (input.id) {
        await own(await items.find(input.id));
        const { id, ...rest } = input;
        return items.patch(id, { ...rest, completedAt });
      }
      return items.insert({ ...input, userId: me(), completedAt } as Omit<JourneyItem, "id" | "createdAt" | "updatedAt">, "ji");
    }),
  deleteItem: (id) =>
    request(async () => {
      await own(await items.find(id));
      await items.remove(id);
    }),

  listAreas: () => request(async () => (await areas.all()).filter((a) => a.userId === me())),
  saveArea: (input) =>
    request(async () => {
      required(input.skill, "Name the skill.");
      const levels = [input.currentLevel, input.targetLevel];
      if (levels.some((l) => !Number.isInteger(l) || l < 1 || l > 5)) throw new RepositoryError("Levels run from 1 (Awareness) to 5 (Expert).", "validation");
      // Employees assess themselves. A manager-confirmed or certified level stays only while the level is unchanged.
      if (input.id) {
        const current = await own(await areas.find(input.id));
        const { id, ...rest } = input;
        return areas.patch(id, { ...rest, basis: current.currentLevel === input.currentLevel ? current.basis : "self-assessed" });
      }
      return areas.insert({ ...input, basis: "self-assessed", userId: me() }, "da");
    }),
  deleteArea: (id) =>
    request(async () => {
      await own(await areas.find(id));
      await areas.remove(id);
    }),

  listPortfolio: () => request(async () => (await portfolio.all()).filter((p) => p.userId === me())),
  savePortfolioEntry: (input) =>
    request(async () => {
      required(input.title, "Give it a title.");
      required(input.description, "Describe it briefly.");
      validDate(input.date, "Choose a date.");
      if (input.link && !/^https:\/\/\S+$/.test(input.link)) throw new RepositoryError("Links must start with https://.", "validation");
      if (input.id) {
        await own(await portfolio.find(input.id));
        const { id, ...rest } = input;
        return portfolio.patch(id, rest);
      }
      return portfolio.insert({ ...input, userId: me() } as Omit<PortfolioEntry, "id" | "createdAt" | "updatedAt">, "pf");
    }),
  deletePortfolioEntry: (id) =>
    request(async () => {
      const entry = await own(await portfolio.find(id));
      await portfolio.remove(id);
      for (const file of entry.evidence) await database.deleteBlob(file.blobId);
    }),
  uploadEvidence: (file) =>
    request(async () => {
      me();
      if (file.size > MAX_EVIDENCE) throw new RepositoryError("Files must be 10 MB or smaller.", "validation");
      if (!EVIDENCE_TYPES.test(file.type)) throw new RepositoryError("Upload a PDF, image, Word, Excel or text file.", "validation");
      const blobId = createId("ev");
      await database.putBlob(blobId, file);
      return { id: createId("evf"), name: file.name, sizeBytes: file.size, mimeType: file.type, blobId };
    }),

  listEmployment: () => request(async () => (await employment.all()).filter((r) => r.userId === me()).sort((a, b) => b.startDate.localeCompare(a.startDate))),

  getShared: (userId) =>
    request(async (): Promise<SharedJourney> => {
      const viewer = me();
      const report = (await users.all()).find((u) => u.id === userId);
      if (!report || report.managerId !== viewer) throw new RepositoryError("You can only view the shared journey of your direct reports.", "validation");
      const profile = await profileFor(userId);
      const sharing = profile?.sharing ?? PRIVATE;
      const theirs = <T extends { userId: ID }>(list: T[]) => list.filter((x) => x.userId === userId);
      return {
        userId,
        sharing,
        vision: sharing.vision ? (profile?.vision ?? null) : null,
        roadmap: sharing.roadmap
          ? { summary: profile?.roadmapSummary ?? "", nextRole: profile?.nextRole ?? null, milestones: theirs(await items.all()).filter((i) => i.type === "milestone"), areas: theirs(await areas.all()) }
          : null,
        portfolio: sharing.portfolio ? theirs(await portfolio.all()).filter((p) => !p.archived) : null,
        achievements: sharing.achievements ? theirs(await achievements.all()) : null,
      };
    }),
};
