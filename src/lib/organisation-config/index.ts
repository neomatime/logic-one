import type { ExploreSection, OrganisationConfig } from "@/types/explore";

/** Organisation-aware labels, e.g. "Life at HIMARK", "HIMARK Careers", "HIMARK Shop". */
export function sectionLabel(config: Pick<OrganisationConfig, "shortName">, section: ExploreSection): string {
  switch (section) {
    case "overview":
      return "Overview";
    case "story":
      return "Our Story";
    case "people":
      return "Our People";
    case "life":
      return `Life at ${config.shortName}`;
    case "careers":
      return `${config.shortName} Careers`;
    case "news":
      return "News & Updates";
    case "awards":
      return `${config.shortName} Awards`;
    case "shop":
      return `${config.shortName} Shop`;
  }
}

/** Short labels for the top navigation. */
export function navLabel(config: Pick<OrganisationConfig, "shortName">, section: ExploreSection): string {
  if (section === "life") return `Life at ${config.shortName}`;
  if (section === "careers") return "Careers";
  if (section === "shop") return "Shop";
  if (section === "awards") return "Awards";
  return sectionLabel(config, section);
}

export const SECTION_PATH: Record<ExploreSection, string> = {
  overview: "/explore",
  story: "/explore/story",
  people: "/explore/people",
  life: "/explore/life",
  careers: "/explore/careers",
  news: "/explore/news",
  awards: "/explore/awards",
  shop: "/explore/shop",
};

export const SECTION_ORDER: ExploreSection[] = ["overview", "story", "people", "life", "careers", "news", "awards", "shop"];

export function enabledSections(config: OrganisationConfig): ExploreSection[] {
  return SECTION_ORDER.filter((s) => s === "overview" || config.enabledModules[s]);
}

/** Can this viewer open the section? Employee-only sections need a signed-in employee. */
export function sectionVisible(config: OrganisationConfig, section: ExploreSection, signedIn: boolean) {
  if (section !== "overview" && !config.enabledModules[section]) return false;
  return config.sectionVisibility[section] === "public" || signedIn;
}

export function formatMoney(amount: number, currency: Pick<OrganisationConfig["currency"], "code" | "locale">) {
  return new Intl.NumberFormat(currency.locale, { style: "currency", currency: currency.code, maximumFractionDigits: 0 }).format(amount);
}
