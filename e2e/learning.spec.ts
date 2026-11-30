import { expect, test } from "@playwright/test";
import { fastNetwork, signIn, signInAs } from "./helpers";

async function signOut(page: Parameters<typeof signIn>[0]) {
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Sign Out" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("module quizzes unlock the course in order and the final test awards competence", async ({ page }) => {
  await fastNetwork(page);
  await signIn(page);
  await page.goto("/learning/library/c-logic-one");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("LOGIC ONE Fundamentals");

  const contents = page.getByRole("navigation", { name: "Course contents" });
  await expect(contents.getByText("Finish module 1 first")).toBeVisible();
  await expect(contents.getByText("Complete every module first")).toBeVisible();

  // John's seeded progress has the first two lessons complete, but Module 2 remains
  // locked until he passes Module 1's checkpoint.
  await contents.getByRole("button", { name: "Module quiz" }).nth(0).click();
  let groups = page.locator("fieldset");
  await groups.nth(0).getByRole("radio").nth(1).check();
  await groups.nth(1).getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Not yet passed")).toBeVisible();
  await expect(page.getByText(/Module 1 covers/)).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  groups = page.locator("fieldset");
  await groups.nth(0).getByRole("radio").nth(0).check();
  await groups.nth(1).getByRole("radio").nth(0).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Assessment passed")).toBeVisible();
  // Passing module 1's quiz unlocks module 2; module 3 stays locked behind module 2.
  await expect(contents.getByText("Finish module 1 first")).toHaveCount(0);
  await expect(contents.getByText("Finish module 2 first")).toBeVisible();
  await expect(contents.getByRole("button", { name: "Module quiz" }).nth(1)).toBeEnabled();

  // Module 2's lessons are already complete in the demo seed, so pass its quiz.
  await contents.getByRole("button", { name: "Module quiz" }).nth(1).click();
  groups = page.locator("fieldset");
  await groups.nth(0).getByRole("radio").nth(1).check();
  await groups.nth(1).getByRole("radio").nth(0).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Assessment passed")).toBeVisible();

  // Finish Module 3, pass its quiz, and unlock the final test.
  await contents.getByRole("button", { name: /^Not started Learning, Compliance and Performance: Key Concepts/ }).click();
  await page.getByRole("button", { name: "Mark as complete" }).click();
  await expect(page.getByRole("article", { name: "Lesson" }).getByText("Lesson completed")).toBeVisible();
  await contents.getByRole("button", { name: "Module quiz" }).nth(2).click();
  groups = page.locator("fieldset");
  await groups.nth(0).getByRole("radio").nth(2).check();
  await groups.nth(1).getByRole("radio").nth(0).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Assessment passed")).toBeVisible();

  // Every module is complete, so the final test is unlocked.
  await expect(contents.getByText("Complete every module first")).toHaveCount(0);
  await expect(contents.getByRole("button", { name: "Final test" })).toBeEnabled();
  await contents.getByRole("button", { name: "Final test" }).click();
  groups = page.locator("fieldset");
  await expect(groups.first()).toBeVisible();
  const finalQuestionCount = await groups.count();
  for (let i = 0; i < finalQuestionCount; i += 1) await groups.nth(i).getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Not yet passed")).toBeVisible();
  await expect(page.getByText("2 attempts left.", { exact: false })).toBeVisible();
  await expect(page.getByText("Compliance > Policies & Controls")).toHaveCount(0);

  await page.getByRole("button", { name: "Retake assessment" }).click();
  groups = page.locator("fieldset");
  for (let i = 0; i < finalQuestionCount; i += 1) await groups.nth(i).getByRole("radio").nth(0).check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText("Assessment passed")).toBeVisible();
  const competence = page.getByRole("region", { name: "Competence status" });
  await expect(competence.getByText("Competent", { exact: true })).toBeVisible();
  await expect(competence.getByText(/Valid until/)).toBeVisible();

  // Passing the final test also issues the certificate.
  await page.goto("/learning/certifications");
  await expect(page.getByRole("row", { name: /LOGIC ONE Fundamentals/ })).toBeVisible();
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

test("managers see at-risk competence first and grant extra attempts with a reason", async ({ page }) => {
  await fastNetwork(page);
  await signInAs(page, /Naledi Mokoena/);
  await page.goto("/learning/library/c-hse");
  const contents = page.getByRole("navigation", { name: "Course contents" });
  for (const title of [
    "Safety Responsibilities: Walkthrough",
    "Safety Responsibilities: Key Concepts",
    "Hazard Identification: Walkthrough",
    "Hazard Identification: Key Concepts",
    "Incident Reporting: Walkthrough",
    "Incident Reporting: Key Concepts",
  ]) {
    await contents.getByText(title, { exact: true }).click();
    await page.getByRole("button", { name: "Mark as complete" }).click();
    await expect(page.getByRole("article", { name: "Lesson" }).getByText("Lesson completed")).toBeVisible();
  }

  await contents.getByRole("button", { name: "Final test" }).click();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const groups = page.locator("fieldset");
    await expect(groups.first()).toBeVisible();
    const count = await groups.count();
    for (let i = 0; i < count; i += 1) await groups.nth(i).getByRole("radio").last().check();
    await page.getByRole("button", { name: "Submit answers" }).click();
    await expect(page.getByText("Not yet passed")).toBeVisible();
    if (attempt < 2) await page.getByRole("button", { name: "Retake assessment" }).click();
  }
  await expect(page.getByRole("region", { name: "Competence status" }).getByText("Not yet competent", { exact: true })).toBeVisible();

  await signOut(page);
  await signInAs(page, /John Mathebula/);
  await page.goto("/performance/learning");
  const teamTable = page.getByRole("table", { name: "Team competence" });
  const firstRow = teamTable.getByRole("row").nth(1);
  await expect(firstRow).toContainText("Naledi Mokoena");
  await expect(firstRow).toContainText("Health & Safety at Work");
  await expect(firstRow).toContainText("Not yet competent");

  await signOut(page);
  await signInAs(page, /Lerato Dlamini/);
  await page.goto("/learning/library/c-hse");
  const roster = page.getByRole("region", { name: "Competence roster" });
  const naledi = roster.getByRole("row", { name: /Naledi Mokoena/ });
  await expect(naledi).toContainText("Not yet competent");
  await naledi.getByRole("button", { name: "Actions for Naledi Mokoena" }).click();
  await page.getByRole("menuitem", { name: "Grant extra attempts" }).click();
  await page.getByLabel("Reason").fill("Coaching completed");
  await page.getByRole("button", { name: "Grant attempts" }).click();
  await expect(naledi).toContainText("In progress");
});
