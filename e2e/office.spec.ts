import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
});

test("edits a Word document, saves a version and converts it to PDF", async ({ page }) => {
  await page.goto("/documents");
  await page.getByRole("button", { name: "Actions for Change Management SOP.docx" }).click();
  await page.getByRole("menuitem", { name: "Edit in Word" }).click();
  await expect(page).toHaveURL(/\/documents\/edit\//);

  const editor = page.getByRole("textbox", { name: "Document text" });
  await expect(editor).toContainText("Purpose");
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Changes need Change Advisory Board approval.");
  await page.getByRole("button", { name: "Save version" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save version" }).click();
  await expect(page.getByText("Version 2", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Convert to PDF" }).click();
  await expect(page).toHaveURL(/\?doc=/);
  await expect(page.getByRole("dialog")).toContainText("Change Management SOP.pdf");
});

test("edits cells in an Excel document", async ({ page }) => {
  await page.goto("/documents");
  await page.getByRole("button", { name: "Actions for Risk Register.xlsx" }).click();
  await page.getByRole("menuitem", { name: "Edit in Excel" }).click();
  await page.getByRole("textbox", { name: "A2", exact: true }).fill("R-001");
  await page.getByRole("textbox", { name: "B2", exact: true }).fill("Supplier delay");
  await page.getByRole("button", { name: "Save version" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save version" }).click();
  await expect(page.getByText("Version 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "B2", exact: true })).toHaveValue("Supplier delay");
});

test("expands the editor and a PDF preview to full view", async ({ page }) => {
  await page.goto("/documents");
  await page.getByRole("button", { name: "Actions for Change Management SOP.docx" }).click();
  await page.getByRole("menuitem", { name: "Edit in Word" }).click();
  await page.getByRole("button", { name: "Expand editor" }).click();
  await expect(page.getByRole("button", { name: "Exit full editor" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Document text" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Expand editor" })).toBeVisible();

  await page.getByRole("button", { name: "Convert to PDF" }).click();
  const preview = page.getByRole("dialog");
  await preview.getByRole("button", { name: "Expand document view" }).click();
  await expect(preview.getByRole("button", { name: "Exit full document view" })).toBeVisible();
  await preview.getByRole("button", { name: "Exit full document view" }).click();
  await expect(preview.getByRole("button", { name: "Expand document view" })).toBeVisible();
});

