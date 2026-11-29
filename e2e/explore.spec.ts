import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
});

test("the profile menu switches between Workspace and Explore Organisation", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Open profile menu" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toContainText("John Mathebula");
  await expect(menu).not.toContainText(/demo role/i);
  await expect(menu.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await menu.getByRole("menuitem", { name: /Explore Organisation/ }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menu").getByRole("menuitem", { name: /Workspace/ }).click();
  await expect(page).toHaveURL(/\/overview/);
});

test("public visitors see public content only and cannot reach the shop", async ({ page }) => {
  await page.goto("/explore/news");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("HIMARK Summer Social")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New article" })).toHaveCount(0);
  await page.goto("/explore/shop");
  await expect(page.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
  await page.goto("/overview");
  await expect(page).not.toHaveURL(/\/overview/);
});

test("Our People shows the organisational structure", async ({ page }) => {
  await page.goto("/explore/people");
  const chart = page.getByRole("region", { name: "Organisational structure" });
  await expect(chart).toContainText("Board of Directors");
  await expect(chart.getByRole("list", { name: "Group executives" }).getByRole("listitem")).toHaveCount(5);
});

test("HR creates and publishes a vacancy", async ({ page }) => {
  await signIn(page);
  await page.goto("/explore/careers");
  await page.getByRole("button", { name: "New vacancy" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Role title").fill("Data Platform Engineer");
  await choose(page, dialog.getByLabel("Department"), "Engineering");
  await choose(page, dialog.getByLabel("Division"), "Products & Platforms");
  await choose(page, dialog.getByLabel("Location"), "Pretoria");
  await dialog.getByLabel("Application deadline").fill("2027-01-31");
  await dialog.getByLabel("Summary").fill("Build the data platform behind our mining and operations products.");
  await dialog.getByLabel("Responsibilities (one per line)").fill("Design pipelines\nOwn data quality");
  await dialog.getByLabel("Requirements (one per line)").fill("Three years of data engineering");
  await choose(page, dialog.getByLabel("Status"), "Published");
  await dialog.getByRole("button", { name: "Save vacancy" }).click();
  await expect(page.getByRole("region", { name: "Vacancies" })).toContainText("Data Platform Engineer");
});

test("an employee orders merchandise through the demo checkout", async ({ page }) => {
  await signIn(page);
  await page.goto("/explore/shop/prd-1");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "View cart" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await page.getByRole("button", { name: "Confirm demo order" }).click();
  await expect(page.getByRole("dialog")).toContainText(/HM-DEMO-\d{4}/);
  await expect(page.getByRole("dialog")).toContainText("No payment has been taken");
});

test("administrators edit the organogram in Settings", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/structure");
  const executives = page.getByRole("region", { name: "Executives" });
  await executives.getByRole("button", { name: "Add executive" }).click();
  await executives.getByRole("textbox", { name: "Executive 6" }).fill("Group CTO");
  await page.getByRole("button", { name: "Save structure" }).click();
  await expect(page.getByText("Organisation structure saved")).toBeVisible();
  await page.goto("/explore/people");
  await expect(page.getByRole("list", { name: "Group executives" })).toContainText("Group CTO");
});

test("the organogram shows heads and teams with links to their profiles", async ({ page }) => {
  await page.goto("/explore/people");
  const team = page.getByRole("list", { name: "Engineering team" });
  await expect(team).toContainText("Thabo Maseko");
  await team.getByRole("link", { name: /Thabo Maseko/ }).click();
  await expect(page.getByRole("region", { name: "In the organisation" })).toContainText("Craig Naidoo");
});
