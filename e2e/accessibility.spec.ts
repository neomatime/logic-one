import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

const PAGES = ["/overview", "/documents", "/learning", "/learning/library", "/compliance", "/compliance/policies", "/performance", "/performance/individual-development", "/kpis", "/kpis/approvals", "/my-work", "/my-work?tab=log", "/performance/team", "/settings"];

test("sign-in page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

for (const path of PAGES) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await fastNetwork(page);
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
