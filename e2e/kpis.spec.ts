import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
});

test("KPIs sits below Performance in the sidebar", async ({ page }) => {
  const links = page.getByRole("navigation", { name: "Primary" }).getByRole("link");
  const labels = (await links.allInnerTexts()).map((t) => t.trim());
  expect(labels.indexOf("KPIs")).toBe(labels.indexOf("Performance") + 1);
});

test("manager sends a draft, employee signs (demo), manager countersigns", async ({ page }) => {
  await page.goto("/kpis/team");
  await page.getByRole("row", { name: /Zanele Khumalo/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("2026 KPI Agreement");

  // Weightings must total 100%
  await page.getByRole("button", { name: "Edit draft" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Weight %").first().fill("40");
  await dialog.getByRole("button", { name: "Save & send to employee" }).click();
  await expect(dialog.getByRole("alert")).toContainText("must total 100%");
  await dialog.getByLabel("Weight %").first().fill("25");
  await dialog.getByRole("button", { name: "Save & send to employee" }).click();
  await expect(page.getByText("Awaiting employee")).toBeVisible();

  // Demo: employee signs
  await page.getByRole("button", { name: /Accept & sign as Zanele/ }).click();
  const sign = page.getByRole("dialog");
  await expect(sign).toContainText("not create a legally verified electronic signature");
  await expect(sign.getByRole("button", { name: "Sign agreement" })).toBeDisabled();
  await sign.getByRole("checkbox").click();
  await sign.getByRole("button", { name: "Sign agreement" }).click();
  await expect(page.getByText("Awaiting manager")).toBeVisible();

  // Manager countersigns
  await page.getByRole("button", { name: "Countersign & approve" }).click();
  await page.getByRole("dialog").getByRole("checkbox").click();
  await page.getByRole("dialog").getByRole("button", { name: "Countersign & activate" }).click();
  await expect(page.getByText("Signed & locked")).toBeVisible();
  await expect(page.getByRole("region", { name: "Sign-off" })).toContainText("Demo attestation");
  await expect(page.getByRole("button", { name: "Edit draft" })).toHaveCount(0);
});

test("approvals lists items awaiting the signed-in user", async ({ page }) => {
  await page.goto("/kpis/approvals");
  const mine = page.getByRole("region", { name: "Awaiting your action" });
  await expect(mine).toContainText("Sipho Ndlovu");
  await expect(mine).toContainText("Kagiso Lebone");
  await expect(mine).toContainText("Ruan Botha");
});

test("employee records progress with evidence on an active agreement", async ({ page }) => {
  await page.goto("/kpis");
  await page.getByRole("link", { name: "Open agreement" }).first().click();
  await page.getByRole("button", { name: "Update" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/Current value/).fill("5");
  await dialog.getByLabel("Comment").fill("All five objectives signed off");
  await dialog.getByLabel(/Evidence/).setInputFiles({ name: "signoff.txt", mimeType: "text/plain", buffer: Buffer.from("sponsor sign-off") });
  await dialog.getByRole("button", { name: "Save progress" }).click();
  await expect(page.getByText("5 / 5 objectives")).toBeVisible();
  await page.getByText(/progress updates?/).first().click();
  await expect(page.getByText("signoff.txt")).toBeVisible();
});
