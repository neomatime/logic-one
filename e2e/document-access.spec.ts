import { expect, test } from "@playwright/test";
import { fastNetwork, signIn, signInAs } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
});

test("employees see read-only PDFs only", async ({ page }) => {
  await signInAs(page, /Naledi Mokoena/);
  await page.goto("/documents?layout=list");
  await expect(page.getByText("You can view and download the published PDF versions")).toBeVisible();
  await expect(page.getByRole("button", { name: /Upload Document/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New Folder" })).toHaveCount(0);
  await page.getByPlaceholder("Search documents...").fill(".docx");
  await expect(page.getByRole("row", { name: /\.docx/ })).toHaveCount(0);
  await page.getByPlaceholder("Search documents...").fill("Code of Conduct");
  await expect(page.getByRole("row", { name: /HIMARK Code of Conduct\.pdf/ })).toBeVisible();
});

test("administrators see originals tagged admin-only and can switch PDF-only off", async ({ page }) => {
  await signIn(page);
  await page.goto("/documents?layout=list");
  await page.getByPlaceholder("Search documents...").fill(".docx");
  await expect(page.getByRole("row", { name: /\.docx/ }).first()).toContainText("Admins only");

  await page.goto("/settings/documents");
  const access = page.getByRole("region", { name: "Document access" });
  const toggle = access.getByRole("switch", { name: "Employees see PDFs only" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(page.getByText("Document access updated")).toBeVisible();
  await expect(access).toContainText("Employees can currently open every file type");
});
