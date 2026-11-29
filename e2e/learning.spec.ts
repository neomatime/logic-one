import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

test("completing lessons and passing the assessment completes the course and the compliance training", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await expect(page.getByRole("region", { name: "My Compliance" }).getByText("Due in 5 days")).toBeVisible();

  await page.goto("/learning/library/c-cyber");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cybersecurity Essentials");

  // Complete every lesson in order
  for (let i = 0; i < 6; i += 1) {
    await page.getByRole("button", { name: "Mark as complete" }).click();
    await expect(page.getByRole("article", { name: "Lesson" }).getByText("Lesson completed")).toBeVisible();
    const next = page.getByRole("button", { name: /Next lesson/ });
    if (await next.isVisible()) await next.click();
  }

  // The final assessment: answer wrongly first to see feedback, then pass on retake
  await expect(page.getByRole("heading", { name: "Final Assessment" })).toBeVisible();
  const groups = page.locator("fieldset");
  const count = await groups.count();
  for (let i = 0; i < count; i += 1) await groups.nth(i).getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Not yet passed")).toBeVisible();
  await page.getByRole("button", { name: "Retake assessment" }).click();
  // Generic questions put the correct option at index i % 4.
  for (let i = 0; i < count; i += 1) await groups.nth(i).getByRole("radio").nth(i % 4).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Assessment passed")).toBeVisible();

  // The overview reflects the completed training
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "My Compliance" }).getByText("Due in 5 days")).toHaveCount(0);

  // A certificate was issued
  await page.goto("/learning/certifications");
  await expect(page.getByRole("row", { name: /Cybersecurity Essentials/ })).toBeVisible();
});

test("content administrators can create a draft course with a lesson", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/learning/library");
  await page.getByRole("button", { name: "New Course" }).click();
  await page.getByLabel("Title").fill("E2E Client Onboarding Basics");
  await page.getByLabel("Summary").fill("How we onboard new clients consistently.");
  await page.getByRole("radio", { name: "No" }).check();
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E Client Onboarding Basics");
  await page.getByRole("button", { name: "Add module" }).click();
  await page.getByLabel("Module title").fill("Module 1: Welcome");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Actions for Module 1: Welcome" }).click();
  await page.getByRole("menuitem", { name: "Add lesson" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill("Our onboarding checklist");
  await page.getByRole("textbox", { name: "Content" }).fill("## Checklist\n- Confirm the signed agreement\n- Create the client in UNISON");
  await page.getByRole("button", { name: "Add lesson" }).click();
  await expect(page.getByRole("navigation", { name: "Course contents" }).getByRole("button", { name: /Our onboarding checklist/ }).first()).toBeVisible();
});
