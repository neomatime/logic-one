import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
});

test("Team Performance is a Performance tab before Reports", async ({ page }) => {
  await page.goto("/performance");
  const tabs = (await page.getByRole("navigation", { name: "Performance sections" }).getByRole("link").allInnerTexts()).map((t) => t.trim());
  expect(tabs).toEqual(["Overview", "Learning and Performance", "Compliance Performance", "Individual Development", "Team Performance", "Reports"]);
});

test("shows capacity risks and Capacity Unknown honestly", async ({ page }) => {
  await page.goto("/performance/team");
  await expect(page.getByRole("region", { name: "Team overview" })).toContainText("Team KPI Achievement");
  await expect(page.getByRole("region", { name: "Capacity by person" })).toContainText("Capacity Unknown");
  await expect(page.getByRole("region", { name: "Capacity by person" })).toContainText("Over Capacity");
  await expect(page.getByText("Personal reminder")).toHaveCount(0);
});

test("assigning work updates the dashboard and the member view", async ({ page }) => {
  await page.goto("/performance/team");
  await choose(page, page.getByLabel("Employee"), "Anele Zulu");
  const metric = page.getByRole("region", { name: "Team overview" });
  const before = await metric.textContent();
  await page.getByRole("button", { name: "Assign commitment" }).click();
  const dialog = page.getByRole("dialog");
  await choose(page, dialog.getByLabel("Team member"), "Anele Zulu");
  await dialog.getByLabel("Commitment").fill("Prepare usability findings deck");
  await dialog.getByLabel("Deadline").fill("2026-12-04");
  await dialog.getByLabel("Effort estimate (hours)").fill("30");
  await dialog.getByRole("button", { name: "Assign" }).click();
  await expect(metric).not.toHaveText(before ?? "");

  await page.getByRole("row", { name: /Anele Zulu/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anele Zulu");
  await expect(page.getByRole("region", { name: "All active commitments" })).toContainText("Prepare usability findings deck");
});

test("employee records are read-only; clarification can be requested", async ({ page }) => {
  await page.goto("/performance/team");
  await page.getByRole("tab", { name: /Blocked/ }).click();
  const first = page.getByRole("button", { name: /Manager actions for/ }).first();
  await first.click();
  await page.getByRole("menuitem", { name: "Request progress clarification" }).click();
  await page.getByRole("dialog").getByLabel(/Your question/).fill("What do you need from me to unblock this?");
  await page.getByRole("dialog").getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("region", { name: "Support actions" })).toContainText("What do you need from me to unblock this?");
});

test("employees cannot open Team Performance", async ({ page }) => {
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitemradio", { name: "Employee" }).click();
  await page.goto("/performance/team");
  await expect(page.getByText("For managers")).toBeVisible();
});
