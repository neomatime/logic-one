import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
});

test("My Journey opens on My Vision with five tabs in order", async ({ page }) => {
  await page.goto("/my-journey");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Journey");
  const tabs = (await page.getByRole("tablist", { name: "My Journey sections" }).getByRole("tab").allInnerTexts()).map((t) => t.trim());
  expect(tabs).toEqual(["My Vision", "Career Roadmap", "My Portfolio", "My Achievements", "My Timeline"]);
  await expect(page.getByRole("tab", { name: "My Vision" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("region", { name: "Career roadmap progress" })).toContainText("2 of 6");
});

test("updating the vision and completing a milestone updates progress everywhere", async ({ page }) => {
  await page.goto("/my-journey");
  await page.getByRole("button", { name: "Update vision" }).click();
  await page.getByRole("dialog").getByLabel("My career vision").fill("To lead operations delivery across Africa while building a strong bench of future leaders.");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "My career vision" })).toContainText("bench of future leaders");

  await page.getByRole("tab", { name: "Career Roadmap" }).click();
  await expect(page).toHaveURL(/tab=roadmap/);
  const milestones = page.getByRole("region", { name: "Roadmap milestones" });
  await milestones.getByRole("button", { name: "Actions for Lead the VESPER phase 2 rollout" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await choose(page, page.getByRole("dialog").getByRole("combobox", { name: "Status" }), "Completed");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Roadmap progress" })).toContainText("3 of 6");

  await page.getByRole("tab", { name: "My Vision" }).click();
  await expect(page.getByRole("region", { name: "Career roadmap progress" })).toContainText("3 of 6");
});

test("add a portfolio project with evidence; the glance figures follow", async ({ page }) => {
  await page.goto("/my-journey?tab=portfolio");
  const glance = page.getByRole("region", { name: "Portfolio at a glance" });
  await expect(glance).toContainText("3Projects");
  await page.getByRole("button", { name: "Add to portfolio" }).click();
  await page.getByRole("menuitem", { name: "Project" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Rustenburg safety dashboard");
  await dialog.getByLabel("Description").fill("Built a weekly safety dashboard for site managers.");
  await dialog.getByLabel("My role").fill("Product owner");
  await dialog.getByLabel("Upload supporting evidence").setInputFiles({ name: "dashboard-brief.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 demo") });
  await expect(dialog).toContainText("dashboard-brief.pdf");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Featured projects" })).toContainText("Rustenburg safety dashboard");
  await expect(glance).toContainText("4Projects");
});

test("recorded achievements are editable; verified ones are not", async ({ page }) => {
  await page.goto("/my-journey?tab=achievements");
  const recent = page.getByRole("region", { name: "Recent achievements" });
  await choose(page, recent.getByRole("combobox", { name: "Filter by source" }), "Verified");
  await expect(recent.getByRole("button", { name: /^Actions for/ })).toHaveCount(0);
  await choose(page, recent.getByRole("combobox", { name: "Filter by source" }), "Self-recorded");
  await expect(recent.getByRole("button", { name: /^Actions for/ }).first()).toBeVisible();

  const categories = page.getByRole("region", { name: "Achievement categories" });
  const before = Number((await categories.getByText(/^\d+$/).first().textContent()) ?? "0");
  await page.getByRole("button", { name: "Add achievement" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Achievement").fill("Coached a new team lead to independence");
  await dialog.getByLabel("What you did").fill("Ran fortnightly coaching for three months.");
  await dialog.getByLabel("Impact or outcome").fill("The team lead now runs weekly planning alone.");
  await choose(page, dialog.getByRole("combobox", { name: "Category" }), "People & Leadership");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(categories.getByText(String(before + 1), { exact: true })).toBeVisible();
});

test("add a personal milestone to the timeline and filter by category", async ({ page }) => {
  await page.goto("/my-journey?tab=timeline");
  await page.getByRole("button", { name: "Add milestone" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Guest lecture at Wits Business School");
  await dialog.getByLabel("Date").fill("2026-10-15");
  await dialog.getByRole("button", { name: "Save" }).click();
  const tl = page.getByRole("region", { name: "My journey timeline" });
  await expect(tl).toContainText("Guest lecture at Wits Business School");
  await choose(page, tl.getByRole("combobox", { name: "Filter the timeline" }), "Career");
  await expect(tl).not.toContainText("Guest lecture");
  await expect(tl).toContainText("Joined as Operations Manager");
});

test("employees choose what their manager can see", async ({ page }) => {
  await page.goto("/my-journey");
  await page.getByRole("button", { name: "What my manager can see" }).click();
  const dialog = page.getByRole("dialog");
  // John has no manager on record, so nothing can be shared.
  await expect(dialog).toContainText("don't have a manager");
  await expect(dialog.getByRole("checkbox", { name: "Share my career vision" })).toBeDisabled();
});
