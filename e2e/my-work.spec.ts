import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
});

test("My Journey replaces My Work directly below Overview, and old links still work", async ({ page }) => {
  const labels = (await page.getByRole("navigation", { name: "Primary" }).getByRole("link").allInnerTexts()).map((t) => t.trim());
  expect(labels.slice(0, 2)).toEqual(["Overview", "My Journey"]);
  await page.goto("/my-work?tab=log");
  await expect(page).toHaveURL(/\/kpis\/work\?tab=log$/);
  await page.goto("/my-work?tab=achievements");
  await expect(page).toHaveURL(/\/my-journey\?tab=achievements$/);
});

test("quick-add, block, complete and carry forward tasks", async ({ page }) => {
  await page.goto("/kpis/work");
  await page.getByLabel("Quick add a task for today").fill("Call vendor about API limits");
  await page.keyboard.press("Enter");
  const row = page.getByRole("region", { name: "Tasks" }).getByRole("listitem").filter({ hasText: "Call vendor about API limits" });
  await expect(row).toBeVisible();

  // The same record appears in the week view (date filter, no duplicates)
  await page.getByRole("tab", { name: /This Week/ }).click();
  await expect(page.getByRole("region", { name: "Tasks" }).getByText("Call vendor about API limits")).toHaveCount(1);
  await page.getByRole("tab", { name: /Today/ }).click();

  await page.getByRole("button", { name: "Actions for Call vendor about API limits" }).click();
  await page.getByRole("menuitem", { name: "Record blocker" }).click();
  await page.getByRole("dialog").getByLabel("Blocker").fill("Vendor account manager on leave until Monday");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Vendor account manager on leave");

  await row.getByRole("checkbox", { name: /Complete Call vendor/ }).click();
  await expect(row.getByRole("checkbox")).toBeChecked();

  await page.getByRole("button", { name: "Carry forward to today" }).click();
  await expect(page.getByText("Finalise supplier SLA comments")).toBeVisible();
});

test("log work, link it to a KPI and see it as performance evidence", async ({ page }) => {
  await page.goto("/kpis/work?tab=log");
  await page.getByRole("button", { name: "Log work" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Date").fill("2026-11-20");
  await choose(page, dialog.getByLabel("Category"), "Deliverable");
  await dialog.getByLabel("Title").fill("Field supervisor training pack delivered");
  await dialog.getByLabel("Description").fill("Delivered the VESPER field supervisor training pack to three sites.");
  await dialog.getByRole("button", { name: "Log entry" }).click();
  await expect(page.getByText("Field supervisor training pack delivered")).toBeVisible();

  await page.getByRole("button", { name: "Actions for Field supervisor training pack delivered" }).click();
  await page.getByRole("menuitem", { name: "Link to KPI" }).click();
  await page.getByRole("dialog").getByRole("checkbox", { name: "Learning hours completed" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Save links" }).click();

  await page.goto("/kpis");
  await page.getByRole("link", { name: "Open agreement" }).first().click();
  await page.getByRole("link", { name: "Performance evidence" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Performance Evidence");
  await expect(page.getByRole("region", { name: "Learning hours completed" })).toContainText("Field supervisor training pack delivered");
});

test("an achievement recorded in My Journey appears in work history", async ({ page }) => {
  await page.goto("/my-journey?tab=achievements");
  await page.getByRole("button", { name: "Add achievement" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Achievement").fill("Cut month-end reporting time in half");
  await dialog.getByLabel("What you did").fill("Automated the operations KPI extract from VESPER.");
  await dialog.getByLabel("Impact or outcome").fill("Month-end pack ready two days earlier.");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cut month-end reporting time in half")).toBeVisible();

  await page.goto("/kpis/work?tab=history");
  await choose(page, page.getByLabel("Record type"), "Achievements");
  const history = page.getByRole("region", { name: "Work history" });
  await expect(history).toContainText("Cut month-end reporting time in half");
  await expect(history).not.toContainText("HSE monthly report actions closed");
});

test("generate an annual review draft and submit it", async ({ page }) => {
  await page.goto("/kpis");
  await page.getByRole("link", { name: "Open agreement" }).first().click();
  await page.getByRole("link", { name: "Performance evidence" }).click();
  await page.getByRole("button", { name: "Generate Annual Review" }).click();
  const panel = page.getByRole("region", { name: "Annual review" });
  await expect(panel).toContainText("Draft — Pending Review");
  await expect(panel).toContainText("Manager-verified");
  await expect(panel).toContainText("Not assigned by this draft");
  await panel.getByLabel("Employee comments (your statement)").fill("A strong delivery year with the VESPER rollout.");
  await panel.getByRole("button", { name: "Submit to manager" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Submit" }).click();
  await expect(panel).toContainText("snapshot locked");
});

test("records used in a completed review are locked but accept corrections", async ({ page }) => {
  await page.goto("/kpis/work?tab=history");
  await choose(page, page.getByLabel("Period"), "Custom range");
  await page.getByLabel("From date").fill("2025-01-01");
  const record = page.getByRole("listitem").filter({ hasText: "Incident reporting SOP rolled out" });
  await expect(record).toContainText("Used in completed review");
  await record.getByRole("button", { name: /Add correction/ }).click();
  await page.getByRole("dialog").getByLabel("Correction / explanation").fill("Rollout covered four of five sites; the fifth followed in February.");
  await page.getByRole("dialog").getByRole("button", { name: "Add" }).click();
  await expect(record).toContainText("Rollout covered four of five sites");
});
