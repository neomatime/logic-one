/**
 * Explore Organisation repository contract.
 *
 * Results are already filtered for the viewer: public visitors receive only
 * published, public content (no employee pricing, no employee-only profiles or
 * articles); signed-in employees also receive employee content; administrators
 * with the relevant `explore.*` permission also receive drafts and archives.
 * The backend must apply the same filtering server-side.
 */
import type { ID } from "@/types/domain";
import type { CartLine, Celebration, CultureItem, UpcomingEvent, JobApplication, NewsArticle, OrganisationConfig, PeopleProfile, Product, ShopOrder, Vacancy } from "@/types/explore";

type Editable<T> = Omit<T, "id" | "createdAt" | "updatedAt" | "orgId"> & { id?: ID };

export interface ExploreRepository {
  getConfig(): Promise<OrganisationConfig>;
  updateConfig(patch: Partial<Omit<OrganisationConfig, "id" | "orgId" | "createdAt" | "updatedAt">>): Promise<OrganisationConfig>;

  listPeople(): Promise<PeopleProfile[]>;
  savePerson(input: Editable<PeopleProfile>): Promise<PeopleProfile>;
  setPersonStatus(id: ID, status: PeopleProfile["status"]): Promise<PeopleProfile>;
  /** Employees may edit their own approved profile fields. */
  updateMyProfile(patch: Pick<PeopleProfile, "bio" | "expertise" | "visibleToPublic"> & { linkedInUrl?: string | null; birthday?: PeopleProfile["birthday"]; shareBirthday?: boolean }): Promise<PeopleProfile>;

  listCulture(): Promise<CultureItem[]>;

  /** Birthdays (shared by choice, no year) and work anniversaries in the next `days` days. Employees only; empty for visitors. */
  listCelebrations(days?: number): Promise<Celebration[]>;
  /** Upcoming training sessions and organisation events. Employees only; empty for visitors. */
  listUpcomingEvents(limit?: number): Promise<UpcomingEvent[]>;
  saveCulture(input: Editable<CultureItem>): Promise<CultureItem>;
  setCultureStatus(id: ID, status: CultureItem["status"]): Promise<CultureItem>;

  listVacancies(): Promise<Vacancy[]>;
  saveVacancy(input: Editable<Vacancy>): Promise<Vacancy>;
  setVacancyStatus(id: ID, status: Vacancy["status"]): Promise<Vacancy>;
  /** Demo application capture only — not an applicant tracking system. */
  applyToVacancy(vacancyId: ID, input: Pick<JobApplication, "name" | "email" | "motivation">): Promise<JobApplication>;
  listApplications(): Promise<JobApplication[]>;

  listNews(): Promise<NewsArticle[]>;
  saveNews(input: Editable<NewsArticle>): Promise<NewsArticle>;
  setNewsStatus(id: ID, status: NewsArticle["status"]): Promise<NewsArticle>;

  listProducts(): Promise<Product[]>;
  saveProduct(input: Editable<Product>): Promise<Product>;
  setProductStatus(id: ID, status: Product["status"]): Promise<Product>;
  /** Demo checkout. A payment provider integration replaces this; no payment is taken. */
  placeDemoOrder(lines: CartLine[]): Promise<ShopOrder>;
  listMyOrders(): Promise<ShopOrder[]>;

  uploadImage(file: File): Promise<ID>;
  getImage(blobId: ID): Promise<Blob | undefined>;
}
