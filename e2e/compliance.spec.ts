import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test("acknowledging a policy updates the obligation and the overview", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await expect(page.getByRole("region", { name: "My Compliance" }).getByText("1 pending")).toBeVisible();

  await page.goto("/compliance/policies?policy=pol-infosec");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Information Security Policy");
  await expect(dialog.getByRole("button", { name: "Acknowledge policy" })).toBeDisabled();
  await dialog.getByRole("checkbox").click();
  await dialog.getByRole("button", { name: "Acknowledge policy" }).click();
  await expect(dialog).toContainText("Acknowledged v3.0");

  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "My Compliance" }).getByText("Up to date")).toBeVisible();
});

test("submitting the annual declaration is separate from acknowledging policies", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/compliance/obligations");
  await page.getByRole("region", { name: "Annual declaration" }).getByRole("button", { name: "Complete declaration" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio", { name: "I need to disclose" }).first().click();
  await dialog.getByRole("button", { name: "Submit declaration" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Describe each disclosure");
  await dialog.getByLabel("Disclosure for statement 1").fill("Shareholding in a supplier, approved by my manager.");
  await dialog.getByRole("button", { name: "Submit declaration" }).click();
  await expect(page.getByRole("region", { name: "Annual declaration" })).toContainText("submitted");
});

test("withdrawing an assignment requires a reason", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/compliance/obligations");
  await page.getByRole("button", { name: "Manage Update Risk Register" }).click();
  await page.getByRole("menuitem", { name: "Withdraw assignment" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByRole("button", { name: "Withdraw" })).toBeDisabled();
  await confirm.getByLabel("Reason for withdrawal").fill("Duplicate of Q4 assessment task");
  await confirm.getByRole("button", { name: "Withdraw" }).click();
  await choose(page, page.getByLabel("Filter by status"), "Withdrawn");
  await expect(page.getByRole("row", { name: /Update Risk Register/ })).toContainText("Withdrawn");
});
