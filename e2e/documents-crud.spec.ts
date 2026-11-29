import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

test("create, upload, rename, delete, restore and purge documents", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/documents");

  // Create a folder
  await page.getByRole("button", { name: "New Folder" }).click();
  await page.getByLabel("Folder name").fill("E2E Board Packs");
  await page.getByRole("button", { name: "Create folder" }).click();
  await page.getByRole("link", { name: /E2E Board Packs/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E Board Packs");

  // Upload a document into it
  await page.getByRole("button", { name: "Upload Document" }).first().click();
  await page.getByTestId("upload-input").setInputFiles({ name: "minutes.txt", mimeType: "text/plain", buffer: Buffer.from("Board minutes") });
  await page.getByRole("button", { name: /Upload 1 file/ }).click();
  const row = page.getByRole("row", { name: /minutes\.txt/ });
  await expect(row).toBeVisible();

  // Preview shows the real file content
  await row.getByText("minutes.txt").click();
  await expect(page.getByRole("dialog")).toContainText("Board minutes");
  await page.keyboard.press("Escape");

  // Rename
  await page.getByRole("button", { name: "Actions for minutes.txt" }).click();
  await page.getByRole("menuitem", { name: /Rename/ }).click();
  await page.getByLabel("Name").fill("board-minutes.txt");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("row", { name: /board-minutes\.txt/ })).toBeVisible();

  // Move to Recycle Bin (confirmation required)
  await page.getByRole("button", { name: "Actions for board-minutes.txt" }).click();
  await page.getByRole("menuitem", { name: /Move to Recycle Bin/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Move to Recycle Bin" }).click();
  await expect(page.getByRole("row", { name: /board-minutes\.txt/ })).toHaveCount(0);

  // Restore from the Recycle Bin
  await page.goto("/documents?view=recycle");
  await page.getByRole("button", { name: "Actions for board-minutes.txt" }).click();
  await page.getByRole("menuitem", { name: "Restore" }).click();
  await expect(page.getByRole("row", { name: /board-minutes\.txt/ })).toHaveCount(0);

  // Delete again and purge permanently
  await page.goto("/documents");
  await page.getByPlaceholder("Search documents...").fill("board-minutes");
  await page.getByRole("button", { name: "Actions for board-minutes.txt" }).click();
  await page.getByRole("menuitem", { name: /Move to Recycle Bin/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Move to Recycle Bin" }).click();
  // Wait for the move to be saved before leaving the page.
  await expect(page.getByRole("row", { name: /board-minutes\.txt/ })).toHaveCount(0);
  await page.goto("/documents?view=recycle");
  await page.getByRole("button", { name: "Actions for board-minutes.txt" }).click();
  await page.getByRole("menuitem", { name: "Delete permanently" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByText("The Recycle Bin is empty")).toBeVisible();
});

test("changes persist across a page refresh", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/documents");
  await page.getByRole("button", { name: "New Folder" }).click();
  await page.getByLabel("Folder name").fill("Persistent Folder");
  await page.getByRole("button", { name: "Create folder" }).click();
  await expect(page.getByRole("link", { name: /Persistent Folder/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: /Persistent Folder/ })).toBeVisible();
});
