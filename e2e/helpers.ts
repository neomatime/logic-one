import { expect, type Locator, type Page } from "@playwright/test";

/** Uses the local demo sign-in (no Microsoft authentication is performed). */
export async function signIn(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in with Microsoft" }).click();
  await page.getByRole("button", { name: "Continue to demo" }).click();
  await expect(page).toHaveURL(/\/overview/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("John");
}

/** Removes the simulated latency so workflows run quickly and deterministically. */
export async function fastNetwork(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("logic-one:network-simulation", JSON.stringify({ latencyMs: 0, failureRate: 0 }));
  });
}

/** Chooses an option from a LOGIC ONE dropdown (custom listbox, not a native select). */
export async function choose(page: Page, trigger: Locator, option: string | RegExp) {
  await trigger.click();
  await page.getByRole("option", { name: option, exact: typeof option === "string" }).click();
}
