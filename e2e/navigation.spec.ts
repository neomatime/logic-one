import { expect, test } from "@playwright/test";
import { fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
});

test("redirects to sign-in without a demo session", async ({ page }) => {
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("knowledge, learning and compliance platform");
});

test("every module is reachable from the floating sidebar and tabs", async ({ page }) => {
  await signIn(page);
  const nav = page.getByRole("navigation", { name: "Primary" });
  for (const [label, heading] of [
    ["Documents", "Documents"],
    ["Learning", "Learning"],
    ["Compliance", "Compliance"],
    ["Performance", "Performance"],
    ["Generate", "Generate"],
    ["Settings", "Settings"],
    ["Overview", "John"],
  ] as const) {
    await nav.getByRole("link", { name: new RegExp(`^${label}`) }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
  }
  await page.goto("/performance");
  for (const tab of ["Learning and Performance", "Compliance Performance", "Individual Development", "Reports"]) {
    await page.getByRole("navigation", { name: "Performance sections" }).getByRole("link", { name: tab }).click();
    await expect(page.getByRole("link", { name: tab })).toHaveAttribute("aria-current", "page");
  }
});

test("global search finds a policy and opens it", async ({ page }) => {
  await signIn(page);
  await page.getByRole("combobox", { name: /Search documents/ }).first().fill("acceptable use");
  await page.getByRole("option", { name: /POL-003/ }).click();
  await expect(page).toHaveURL(/\/compliance\/policies\?policy=/);
  await expect(page.getByRole("dialog")).toContainText("Acceptable Use Policy");
});

test("theme toggle switches to dark mode and persists", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
