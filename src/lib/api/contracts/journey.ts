/**
 * My Journey repository contract: an employee's professional growth workspace.
 *
 * Everything is scoped to the signed-in employee. Career aspirations and plans are
 * private by default; a manager sees only what the employee chose to share
 * (`getShared`). Formal role history is maintained by HR and is read-only here.
 * Achievements, qualifications, awards and KPI results are read from their own
 * modules, never copied ("capture once, use everywhere").
 */
import type { ID } from "@/types/domain";
import type { DevelopmentArea, EmploymentRecord, EvidenceFile, JourneyItem, JourneyProfile, JourneySharing, PortfolioEntry, WorkAchievement } from "@/types/domain";

type Editable<T> = Omit<T, "id" | "createdAt" | "updatedAt" | "userId"> & { id?: ID };

export type JourneyProfilePatch = Partial<Pick<JourneyProfile, "vision" | "roadmapSummary" | "nextRole" | "mentorUserId" | "sharing">>;

/** What a manager may see of a direct report's journey: only the parts the employee shared. */
export interface SharedJourney {
  userId: ID;
  sharing: JourneySharing;
  vision: string | null;
  roadmap: { summary: string; nextRole: JourneyProfile["nextRole"]; milestones: JourneyItem[]; areas: DevelopmentArea[] } | null;
  portfolio: PortfolioEntry[] | null;
  achievements: WorkAchievement[] | null;
}

export interface JourneyRepository {
  /** The employee's own profile; created empty and private on first use. */
  getProfile(): Promise<JourneyProfile>;
  updateProfile(patch: JourneyProfilePatch): Promise<JourneyProfile>;

  listItems(): Promise<JourneyItem[]>;
  saveItem(input: Editable<JourneyItem>): Promise<JourneyItem>;
  deleteItem(id: ID): Promise<void>;

  listAreas(): Promise<DevelopmentArea[]>;
  saveArea(input: Editable<DevelopmentArea>): Promise<DevelopmentArea>;
  deleteArea(id: ID): Promise<void>;

  listPortfolio(): Promise<PortfolioEntry[]>;
  savePortfolioEntry(input: Editable<PortfolioEntry>): Promise<PortfolioEntry>;
  deletePortfolioEntry(id: ID): Promise<void>;
  /** Stores a supporting file (PDF, image or Office document, up to 10 MB). */
  uploadEvidence(file: File): Promise<EvidenceFile>;

  /** Formal role history from HR. */
  listEmployment(): Promise<EmploymentRecord[]>;

  /** Managers only: what a direct report chose to share. */
  getShared(userId: ID): Promise<SharedJourney>;
}
