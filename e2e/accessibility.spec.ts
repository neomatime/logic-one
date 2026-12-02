import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

const PAGES = ["/overview", "/documents", "/learning", "/learning/library", "/compliance", "/compliance/policies", "/performance", "/performance/individual-development", "/kpis", "/kpis/approvals", "/my-journey", "/my-journey?tab=roadmap", "/my-journey?tab=portfolio", "/my-journey?tab=achievements", "/my-journey?tab=timeline", "/kpis/work", "/kpis/work?tab=log", "/intelligence", "/intelligence/dashboards", "/intelligence/dashboards/db-executive", "/intelligence/reports", "/intelligence/reports/rp-financial", "/intelligence/data", "/intelligence/data/ds-logistics", "/intelligence/insights", "/intelligence/sources", "/intelligence/sources/src-fleet", "/intelligence/schedules", "/performance/team", "/settings", "/settings/structure", "/documents/edit/doc-5", "/documents/edit/doc-27", "/settings/branding", "/explore/awards", "/explore/awards/aw-delivery", "/explore/awards/aw-innovation", "/explore", "/explore/story", "/explore/people", "/explore/people/roles/pos-eng-3", "/explore/life", "/explore/careers", "/explore/careers/job-1", "/explore/news", "/explore/news/news-1", "/explore/shop", "/explore/shop/prd-1", "/explore/shop/cart"];

test("sign-in page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

for (const path of PAGES) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await fastNetwork(page);
    // Static rendering: axe must not sample scroll-reveal animations mid-fade.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(page);
    await page.goto(path);
    await expect(page.getByRole("status", { name: /Loading/ })).toHaveCount(0, { timeout: 10_000 });
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

test("the main navigation works with the keyboard", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Documents" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/documents/);
});
