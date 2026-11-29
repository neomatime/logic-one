import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test("external development records can be created and edited", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/performance/individual-development");
  await expect(page.getByText("Active External Learning Plans")).toBeVisible();
  const active = page.locator("p", { hasText: /^\d+$/ }).first();
  const before = Number(await active.textContent());

  await page.getByRole("button", { name: "Add", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Programme / certification").fill("Project Management Professional (PMP)");
  await dialog.getByLabel("Provider").fill("PMI");
  await dialog.getByLabel("Start").fill("2026-11-01");
  await dialog.getByLabel("Target completion").fill("2027-06-30");
  await choose(page, dialog.getByLabel("Status"), "In progress");
  await dialog.getByLabel("Progress (%)").fill("10");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Project Management Professional/ })).toBeVisible();
  await expect(active).toHaveText(String(before + 1));

  await page.getByRole("button", { name: "Actions for Project Management Professional (PMP)" }).click();
  await page.getByRole("menuitem", { name: /Edit/ }).click();
  await page.getByRole("dialog").getByLabel("Progress (%)").fill("55");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Project Management Professional/ })).toContainText("55%");
});

test("funding requests validate and appear in My Requests", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/performance/individual-development");
  await expect(page.getByRole("button", { name: "My Requests (3)" })).toBeVisible();
  await page.getByRole("button", { name: "Request External Training" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await expect(dialog.getByText("Enter the programme")).toBeVisible();
  await dialog.getByLabel("Programme").fill("Power BI Data Analyst");
  await dialog.getByLabel("Provider").fill("Microsoft");
  await dialog.getByLabel("Amount (ZAR)").fill("3200");
  await dialog.getByLabel("Business justification").fill("Build operational dashboards for the VESPER rollout.");
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("button", { name: "My Requests (4)" })).toBeVisible();
});
