import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn, signInAs } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
});

test("administrators open the Intelligence Hub from the app launcher", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Apps" }).click();
  await page.getByRole("link", { name: /Intelligence Hub/ }).click();
  await expect(page).toHaveURL(/\/intelligence$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Intelligence Hub");
  const tabs = (await page.getByRole("navigation", { name: "Intelligence Hub" }).getByRole("link").allInnerTexts()).map((t) => t.trim());
  expect(tabs).toEqual(["Overview", "Dashboards", "Reports", "Data Library", "Business Insights", "Data Sources", "Scheduled Reports"]);
  await expect(page.getByRole("region", { name: "Key business indicators" })).toContainText("Revenue");
  await expect(page.getByRole("complementary")).toHaveCount(0); // no sidebar
});

test("employees without access never see the Hub", async ({ page }) => {
  await signInAs(page, /Naledi Mokoena/);
  await page.getByRole("button", { name: "Apps" }).click();
  await expect(page.getByRole("link", { name: /Intelligence Hub/ })).toHaveCount(0);
  await page.goto("/intelligence/reports");
  await expect(page.getByRole("heading", { name: "The Intelligence Hub is for executives and administrators" })).toBeVisible();
});

test("pin a dashboard, open it and change the period", async ({ page }) => {
  await signIn(page);
  await page.goto("/intelligence/dashboards");
  const pinned = page.getByRole("region", { name: "Pinned dashboards" });
  await expect(pinned).not.toContainText("Logistics");
  await page.getByRole("region", { name: "All dashboards" }).getByRole("button", { name: "Pin Logistics" }).click();
  await expect(pinned).toContainText("Logistics");
  await pinned.getByRole("link", { name: "Logistics", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Logistics");
  await choose(page, page.getByRole("combobox", { name: "Reporting period" }), "Last 12 months");
  await expect(page.getByText("Fleet telematics")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/^logistics-.*\.csv$/);
});

test("import a CSV dataset with preview and quality checks", async ({ page }) => {
  await signIn(page);
  await page.goto("/intelligence/data");
  await page.getByRole("button", { name: "Add dataset" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Choose a CSV file").setInputFiles({ name: "site-safety.csv", mimeType: "text/csv", buffer: Buffer.from("Site,Month,Incidents\nRustenburg,2026-10,2\nPretoria,2026-10,\n") });
  await expect(dialog).toContainText("2 rows, 3 columns");
  await expect(dialog).toContainText("1 empty value");
  await dialog.getByLabel("Dataset name").fill("Site safety incidents");
  await dialog.getByRole("button", { name: "Import dataset" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Site safety incidents");
  await expect(page.getByText("Completeness: needs attention")).toBeVisible();
  await expect(page.getByText("1 empty value in “Incidents”")).toBeVisible();
});

test("generate a rule-based insight and open it", async ({ page }) => {
  await signIn(page);
  await page.goto("/intelligence/insights");
  await page.getByRole("button", { name: "Generate insight" }).click();
  const dialog = page.getByRole("dialog");
  await choose(page, dialog.getByRole("combobox", { name: "Measure to analyse" }), "Procurement spend");
  await dialog.getByRole("button", { name: "Run analysis" }).click();
  await expect(page.getByText("Found: Procurement spend requires attention")).toBeVisible();
  await page.getByRole("region", { name: "Key risks & alerts" }).getByRole("link", { name: /Procurement spend requires attention/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Procurement spend requires attention");
  await expect(page.getByText("What evidence supports it?")).toBeVisible();
  await expect(page.getByText("Rule-based")).toBeVisible();
});

test("test a data source and register a new one without credentials", async ({ page }) => {
  await signIn(page);
  await page.goto("/intelligence/sources/src-projects");
  await page.getByRole("button", { name: "Test connection" }).click();
  await expect(page.getByText(/Not connected yet/).first()).toBeVisible();
  await page.goto("/intelligence/sources");
  await page.getByRole("button", { name: "Add data source" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("never entered in, or shown by, the browser");
  await expect(dialog.getByLabel(/password|secret|key/i)).toHaveCount(0);
  await dialog.getByLabel("Name").fill("Sage Intacct");
  await dialog.getByRole("button", { name: "Register source" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sage Intacct");
  await expect(page.getByText("Pending").first()).toBeVisible();
});

test("schedule a report and run it now (simulated, no email)", async ({ page }) => {
  await signIn(page);
  await page.goto("/intelligence/reports/rp-logistics");
  await page.getByRole("main").getByRole("link", { name: "Schedule", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", { name: "Report" })).toContainText("Logistics performance");
  await expect(dialog.getByText("No access to this report").first()).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Send to John Mathebula" }).click();
  await dialog.getByLabel("Schedule name").fill("Daily logistics check");
  await choose(page, dialog.getByRole("combobox", { name: "Frequency" }), "Daily");
  await dialog.getByRole("button", { name: "Schedule report" }).click();
  await expect(page.getByText("Report scheduled")).toBeVisible();
  await page.getByRole("button", { name: "Actions for Daily logistics check" }).click();
  await page.getByRole("menuitem", { name: "Run now" }).click();
  await expect(page.getByText(/No email was sent/)).toBeVisible();
});
