/**
 * Explore Organisation domain model.
 *
 * Every record carries `orgId` so the same components can serve other
 * organisations. Multi-organisation isolation is a future backend responsibility;
 * the prototype only filters by the configured organisation.
 */
import type { Entity, ID, ISODate } from "./domain";

/** Who may see a piece of content. Admin editing is a separate permission. */
export type Audience = "public" | "employees";
export type ContentStatus = "draft" | "published" | "archived";

/** An image: an uploaded file (blob) or a generated demo artwork chosen by seed. */
export interface ImageRef {
  kind: "demo" | "upload" | "brand";
  seed?: number;
  blobId?: ID | null;
  alt: string;
}

export type ExploreSection = "overview" | "story" | "people" | "life" | "careers" | "news" | "awards" | "shop";

export interface OrganisationValue {
  title: string;
  description: string;
}

export interface Milestone {
  id: ID;
  year: string;
  title: string;
  description: string;
}

export interface Division {
  id: ID;
  name: string;
  description: string;
}

/** Organogram shown on Our People. Roles and structure only — never personal data. */
export interface OrgChartUnit {
  id: ID;
  title: string;
  /** Visual emphasis: a solid (filled) box. */
  emphasis?: boolean;
  /** Optional link to a published people profile for the role holder. */
  profileId?: ID | null;
}

/** A position in a department. Each has its own role page on Explore → Our People. */
export interface OrgPosition {
  id: ID;
  title: string;
  /** Why the role exists, in one or two sentences. */
  purpose: string;
  responsibilities: string[];
  /** Profile of the person who holds the role, if any. */
  holderProfileId?: ID | null;
}

export interface OrgChartDepartment {
  id: ID;
  name: string;
  /** Head role title, e.g. "Head of Engineering". Its role page id is `${id}-head`. */
  head: string;
  headPurpose?: string;
  headResponsibilities?: string[];
  /** Executive the head reports to (an `OrgChartUnit` id). */
  reportsToExecutiveId?: ID | null;
  positions: OrgPosition[];
  /** Profile of the person who holds the head role. */
  headProfileId?: ID | null;
  /** Profiles of the employees who report to the head. */
  memberProfileIds?: ID[];
}

export interface OrgChartDivision {
  id: ID;
  name: string;
  description: string;
  stage: "active" | "planned";
  stageLabel: string;
  lead: string;
  /** Profile of the divisional managing director. */
  leadProfileId?: ID | null;
  offering: string[];
}

export interface OrgStructure {
  /** Hide the chart on Our People without losing it. */
  hidden?: boolean;
  title: string;
  principles: string[];
  governance: { title: string; items: string[] };
  board: { title: string; note: string };
  chief: OrgChartUnit & { badge?: string };
  support: { title: string; items: string[] };
  executives: OrgChartUnit[];
  departmentsCaption: string[];
  departments: OrgChartDepartment[];
  divisionsCaption: string[];
  divisions: OrgChartDivision[];
  commercialCaption: string;
  commercialModel: { id: ID; title: string; points: string[] }[];
  pods: { title: string; points: string[] };
  reporting: string[];
}

/**
 * Supplied logo files (served from /public). The crop values trim the artwork's
 * whitespace margins so the logo aligns with surrounding type.
 */
export interface LogoArtwork {
  wordmark: string;
  wordmarkInverse: string;
  /** Single-colour icon used as a mask, so it takes the surrounding text colour. */
  mark?: string;
  /** Visible aspect ratio after cropping, e.g. "1718/239". */
  aspect: string;
  backgroundSize: string;
  backgroundPosition: string;
}

/** Logos uploaded by the organisation in Settings → Branding. They take priority over `artwork`. */
export interface LogoUploads {
  /** Wordmark for light backgrounds. */
  wordmarkBlobId?: ID | null;
  /** Optional wordmark for dark backgrounds; without it the light wordmark is shown in white. */
  wordmarkDarkBlobId?: ID | null;
  /** Square icon. */
  markBlobId?: ID | null;
  /** Recolour the icon to match its background (best for single-colour icons). */
  tintMark?: boolean;
}

/** Typed organisation configuration that drives the whole Explore experience. */
export interface OrganisationConfig extends Entity {
  orgId: ID;
  name: string;
  shortName: string;
  tagline: string;
  logo: { wordmark: string; accentWord?: string; imageBlobId?: ID | null; artwork?: LogoArtwork | null; uploads?: LogoUploads | null };
  colours: { primary: string; accent: string };
  heroImage: ImageRef;
  description: string;
  mission: string;
  vision: string;
  values: OrganisationValue[];
  history: string;
  strategicDirection: string;
  leadershipPhilosophy: string;
  milestones: Milestone[];
  divisions: Division[];
  departments: string[];
  locations: string[];
  contact: { email: string; phone: string; address: string; website: string };
  enabledModules: Record<Exclude<ExploreSection, "overview">, boolean>;
  sectionVisibility: Record<ExploreSection, Audience>;
  currency: { code: string; locale: string };
  shop: { employeePricing: boolean; checkoutMode: "demo" };
  careers: { externalApplyUrl?: string | null };
  /** Optional organogram. Omit to hide the structure section. */
  structure?: OrgStructure | null;
}

interface OrgContent extends Entity {
  orgId: ID;
  status: ContentStatus;
  audience: Audience;
}

export interface PeopleProfile extends Entity {
  orgId: ID;
  /** Optional link to a Workspace user. Only approved profile fields are copied here. */
  userId?: ID | null;
  name: string;
  title: string;
  department: string;
  division: string;
  expertise: string[];
  bio: string;
  /** Optional public LinkedIn profile link (https://www.linkedin.com/in/...). */
  linkedInUrl?: string | null;
  isLeader: boolean;
  photo: ImageRef;
  /** Visibility is controlled separately for employees and the public. */
  visibleToEmployees: boolean;
  visibleToPublic: boolean;
  status: ContentStatus;
  order: number;
}

export type CultureKind = "story" | "event" | "activity" | "achievement" | "development" | "spotlight" | "gallery";

export interface CultureItem extends OrgContent {
  kind: CultureKind;
  title: string;
  summary: string;
  body: string;
  date: ISODate;
  image: ImageRef;
  gallery: ImageRef[];
  videoUrl?: string | null;
}

export type EmploymentType = "Permanent" | "Fixed-term contract" | "Internship" | "Graduate programme";
export type WorkingArrangement = "On-site" | "Hybrid" | "Remote";

export interface Vacancy extends Entity {
  orgId: ID;
  title: string;
  department: string;
  division: string;
  location: string;
  employmentType: EmploymentType;
  workingArrangement: WorkingArrangement;
  deadline: ISODate;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  applyUrl?: string | null;
  status: "draft" | "published" | "closed" | "archived";
  /** `employees` = internal vacancy. */
  audience: Audience;
  publishedAt?: ISODate | null;
}

export interface JobApplication extends Entity {
  orgId: ID;
  vacancyId: ID;
  name: string;
  email: string;
  motivation: string;
  userId?: ID | null;
}

export type NewsCategory = "Company news" | "Leadership updates" | "Achievements" | "Events" | "Recognition" | "Announcements";

export interface NewsArticle extends OrgContent {
  title: string;
  category: NewsCategory;
  summary: string;
  body: string;
  author: string;
  featured: boolean;
  publishedAt?: ISODate | null;
  image: ImageRef;
}

export type ProductCategory = "Apparel" | "Accessories" | "Work Essentials" | "Limited Editions";

export interface ProductVariant {
  id: ID;
  label: string;
  stock: number;
}

export interface Product extends Entity {
  orgId: ID;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  employeePrice?: number | null;
  variants: ProductVariant[];
  images: ImageRef[];
  status: ContentStatus;
  /** Employee-only merchandise needs a signed-in employee to view pricing and buy. */
  employeeOnly: boolean;
}

export interface CartLine {
  productId: ID;
  variantId: ID;
  quantity: number;
}

export interface ShopOrder extends Entity {
  orgId: ID;
  userId: ID;
  lines: { productId: ID; variantId: ID; name: string; variant: string; quantity: number; unitPrice: number }[];
  total: number;
  currency: string;
  status: "demo-confirmed" | "cancelled";
  reference: string;
}

/* Awards ------------------------------------------------------------------ */

/**
 * Award lifecycle: draft → nominations open → voting open → winner announced → archived.
 * Organisations create their own awards; nothing here is hard-coded.
 */
export type AwardStage = "draft" | "nominations" | "voting" | "announced" | "archived";

export interface Award extends Entity {
  orgId: ID;
  title: string;
  category: string;
  description: string;
  criteria: string[];
  image: ImageRef;
  stage: AwardStage;
  nominationsClose?: ISODate | null;
  votingCloses?: ISODate | null;
  /** Who can see the award once announced (nomination and voting always need a signed-in employee). */
  audience: Audience;
  winnerProfileId?: ID | null;
  /** Short public citation for the winner. */
  winnerCitation?: string | null;
  announcedAt?: ISODate | null;
  order: number;
}

export type NominationStatus = "pending" | "approved" | "declined";

export interface AwardNomination extends Entity {
  orgId: ID;
  awardId: ID;
  nomineeProfileId: ID;
  /** Kept for review and audit; never shown to other employees. */
  nominatorUserId: ID;
  reason: string;
  status: NominationStatus;
  reviewNote?: string | null;
}

/** One vote per employee per award. Never returned to anyone except as anonymous totals for administrators. */
export interface AwardVote extends Entity {
  orgId: ID;
  awardId: ID;
  nomineeProfileId: ID;
  voterUserId: ID;
}

/** What an employee sees on the ballot: one entry per approved nominee, with anonymous reasons. */
export interface BallotEntry {
  nomineeProfileId: ID;
  reasons: string[];
}

export interface TallyEntry {
  nomineeProfileId: ID;
  votes: number;
}

