import { expect, test } from "@playwright/test";
import { choose, fastNetwork, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await fastNetwork(page);
});

test("the profile menu switches between Workspace and Explore Organisation", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Open profile menu" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toContainText("John Mathebula");
  await expect(menu).not.toContainText(/demo role/i);
  await expect(menu.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await menu.getByRole("menuitem", { name: /Explore Organisation/ }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menu").getByRole("menuitem", { name: /Workspace/ }).click();
  await expect(page).toHaveURL(/\/overview/);
});

test("public visitors see public content only and cannot reach the shop", async ({ page }) => {
  await page.goto("/explore/news");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("HIMARK Summer Social")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New article" })).toHaveCount(0);
  await page.goto("/explore/shop");
  await expect(page.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
  await page.goto("/overview");
  await expect(page).not.toHaveURL(/\/overview/);
});

test("Our People shows the organisational structure", async ({ page }) => {
  await page.goto("/explore/people");
  const chart = page.getByRole("region", { name: "Organisational structure" });
  await expect(chart).toContainText("Board of Directors");
  await expect(chart.getByRole("list", { name: "Group executives" }).getByRole("listitem")).toHaveCount(5);
});

test("HR creates and publishes a vacancy", async ({ page }) => {
  await signIn(page);
  await page.goto("/explore/careers");
  await page.getByRole("button", { name: "New vacancy" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Role title").fill("Data Platform Engineer");
  await choose(page, dialog.getByLabel("Department"), "Engineering");
  await choose(page, dialog.getByLabel("Division"), "Products & Platforms");
  await choose(page, dialog.getByLabel("Location"), "Pretoria");
  await dialog.getByLabel("Application deadline").fill("2027-01-31");
  await dialog.getByLabel("Summary").fill("Build the data platform behind our mining and operations products.");
  await dialog.getByLabel("Responsibilities (one per line)").fill("Design pipelines\nOwn data quality");
  await dialog.getByLabel("Requirements (one per line)").fill("Three years of data engineering");
  await choose(page, dialog.getByLabel("Status"), "Published");
  await dialog.getByRole("button", { name: "Save vacancy" }).click();
  await expect(page.getByRole("region", { name: "Vacancies" })).toContainText("Data Platform Engineer");
});

test("an employee orders merchandise through the demo checkout", async ({ page }) => {
  await signIn(page);
  await page.goto("/explore/shop/prd-1");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "View cart" }).click();
  await page.getByRole("button", { name: "Place demo order" }).click();
  await page.getByRole("button", { name: "Confirm demo order" }).click();
  await expect(page.getByRole("dialog")).toContainText(/HM-DEMO-\d{4}/);
  await expect(page.getByRole("dialog")).toContainText("No payment has been taken");
});

test("administrators edit the organogram in Settings", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/structure");
  const executives = page.getByRole("region", { name: "Executives" });
  await executives.getByRole("button", { name: "Add executive" }).click();
  await executives.getByRole("textbox", { name: "Executive 6" }).fill("Group CTO");
  await page.getByRole("button", { name: "Save structure" }).click();
  await expect(page.getByText("Organisation structure saved")).toBeVisible();
  await page.goto("/explore/people");
  await expect(page.getByRole("list", { name: "Group executives" })).toContainText("Group CTO");
});

test("the organogram shows heads and teams with links to their profiles", async ({ page }) => {
  await page.goto("/explore/people");
  const team = page.getByRole("list", { name: "Engineering team" });
  await expect(team).toContainText("Thabo Maseko");
  await team.getByRole("link", { name: /Thabo Maseko/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Thabo Maseko" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Manager" })).toContainText("Craig Naidoo");
  await expect(page.getByRole("region", { name: /Team members/ })).toContainText("Thabo Maseko");
});

test("employees nominate a colleague and vote for an award", async ({ page }) => {
  await signIn(page);
  await page.goto("/explore/awards/aw-innovation");
  const portal = page.getByRole("region", { name: "Nomination portal" });
  await portal.getByRole("button", { name: "Nominate a colleague" }).click();
  const dialog = page.getByRole("dialog");
  await choose(page, dialog.getByLabel("Colleague"), /Zanele Khumalo/);
  await dialog.getByLabel("Why do they deserve this award?").fill("Zanele built a requirements toolkit the whole consulting team now uses.");
  await dialog.getByRole("button", { name: "Submit nomination" }).click();
  await expect(dialog).toContainText("Nomination received");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("region", { name: "Your nominations" })).toContainText("Awaiting review");

  await page.goto("/explore/awards/aw-delivery");
  const ballot = page.getByRole("region", { name: "Ballot" });
  await ballot.getByRole("radio", { name: "Vote for Thabo Maseko" }).check();
  await ballot.getByRole("button", { name: "Cast my vote" }).click();
  await expect(ballot).toContainText("You have voted");
});

test("public visitors see awards and winners but cannot vote", async ({ page }) => {
  await page.goto("/explore/awards");
  await expect(page.getByRole("region", { name: "Winners" })).toContainText("Culture Champion 2025");
  await page.goto("/explore/awards/aw-delivery");
  await expect(page.getByRole("region", { name: "Ballot" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Sign in as an employee" })).toBeVisible();
});

test("each organogram position opens its own role profile", async ({ page }) => {
  await page.goto("/explore/people");
  await page.getByRole("list", { name: "Engineering positions" }).getByRole("link", { name: "Backend Engineering" }).click();
  await expect(page).toHaveURL(/\/explore\/people\/roles\/pos-eng-3$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Backend Engineering");
  await page.getByRole("link", { name: "Head of Engineering", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Head of Engineering");
});

test("the Overview hub gives employees systems, resources, celebrations, support and events", async ({ page }) => {
  await signIn(page);
  await page.goto("/explore");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inside HIMARK");
  const systems = page.getByRole("region", { name: "Your systems" });
  await expect(systems).toContainText("Not connected yet");
  await systems.getByRole("button", { name: "View all systems" }).click();
  await expect(page.getByRole("dialog")).toContainText("eSign");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Resources & assets" }).getByRole("link", { name: /Templates/ })).toHaveAttribute("href", "/documents/f-templates");
  await expect(page.getByRole("region", { name: "Find support" })).toContainText("IT Support");
  await expect(page.getByRole("region", { name: "Upcoming events" })).toContainText("Year-end leadership briefing");
  const celebrations = page.getByRole("region", { name: "Celebrations" });
  await expect(celebrations).toContainText("Birthday today");
  await celebrations.getByRole("link", { name: "Naledi Mokoena" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Naledi Mokoena" })).toBeVisible();
  // Mission & Vision and the sections below are unchanged.
  await page.goto("/explore");
  await expect(page.getByText("Mission", { exact: true })).toBeVisible();
});

test("visitors see the hero and updates but no internal shortcuts", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inside HIMARK");
  await expect(page.getByRole("region", { name: "Organisation updates" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Your systems" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Find support" })).toHaveCount(0);
});

test("administrators connect a system and hide a hub section in Settings", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/hub");
  await page.getByLabel("Link (https://)").nth(5).fill("https://payroll.example.com");
  await page.getByRole("switch", { name: "Show Upcoming events" }).click();
  await page.getByRole("button", { name: "Save hub" }).click();
  await expect(page.getByText("Explore hub saved")).toBeVisible();
  await page.goto("/explore");
  await expect(page.getByRole("region", { name: "Your systems" }).getByRole("link", { name: /Payroll/ })).toHaveAttribute("href", "https://payroll.example.com");
  await expect(page.getByRole("region", { name: "Upcoming events" })).toHaveCount(0);
});

test("administrators replace the hero background used across the product", async ({ page }) => {
  // A 1×1 PNG stands in for the client's own artwork.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await signIn(page);
  await page.goto("/settings/branding");
  const panel = page.getByRole("region", { name: "Hero background" });
  await expect(panel).toContainText("Using the default LOGIC ONE artwork");
  await panel.getByLabel("Upload hero background").setInputFiles({ name: "client-hero.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Hero background updated")).toBeVisible();
  await choose(page, panel.getByRole("combobox", { name: "Keep in view when cropped" }), "Centre");
  await expect(page.getByText("Hero background updated").first()).toBeVisible();

  for (const path of ["/overview", "/explore"]) {
    await page.goto(path);
    const hero = page.locator("img.l1-hero-image").first();
    await expect(hero).toHaveAttribute("src", /^blob:/);
    await expect(hero).toHaveClass(/object-center/);
  }

  await page.goto("/settings/branding");
  await page.getByRole("region", { name: "Hero background" }).getByRole("button", { name: "Restore default" }).click();
  await expect(page.getByRole("region", { name: "Hero background" })).toContainText("Using the default LOGIC ONE artwork");
  await page.goto("/overview");
  await expect(page.locator("img.l1-hero-image").first()).toHaveAttribute("src", /logic-one-hero-background/);
});

test("administrators rebrand the product logo, tagline and sign-in background", async ({ page }) => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await signIn(page);
  await page.goto("/settings/branding");
  const product = page.getByRole("region", { name: "Product logo & name" });
  await product.getByLabel("Upload product logo", { exact: true }).setInputFiles({ name: "client-logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Product branding updated").first()).toBeVisible();
  await product.getByLabel("Product name").fill("Acme Hub");
  await product.getByLabel("Tagline beside the logo").fill("People & Policy");
  await product.getByRole("button", { name: "Save name & tagline" }).click();
  const signInPanel = page.getByRole("region", { name: "Sign-in page background" });
  await expect(signInPanel).toContainText("Using the hero background");
  await signInPanel.getByLabel("Upload sign-in background").setInputFiles({ name: "client-signin.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Sign-in background updated")).toBeVisible();

  await page.goto("/overview");
  const logo = page.getByRole("banner").getByRole("img", { name: "Acme Hub" }).first().locator("img").first();
  await expect(logo).toHaveAttribute("src", /^blob:/);
  await expect(page.getByRole("banner")).toContainText("People & Policy");

  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Sign Out" }).click();
  await expect(page.getByRole("button", { name: "Sign in with Microsoft" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Acme Hub" }).first().locator("img").first()).toHaveAttribute("src", /^blob:/);
  await expect(page.locator("img.l1-hero-image").first()).toHaveAttribute("src", /^blob:/);
});

test("administrators upload a dark-mode logo on its own and set the dark mode background", async ({ page }) => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await signIn(page);
  await page.goto("/settings/branding");
  const product = page.getByRole("region", { name: "Product logo & name" });
  await product.getByLabel("Upload product logo for dark backgrounds").setInputFiles({ name: "dark-logo.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Product branding updated").first()).toBeVisible();

  const dark = page.getByRole("region", { name: "Dark mode background" });
  await dark.getByLabel("Background colour", { exact: true }).fill("#dddddd");
  await expect(dark).toContainText("too light");
  await expect(dark.getByRole("button", { name: "Save colour" })).toBeDisabled();
  await dark.getByLabel("Background colour", { exact: true }).fill("#1a0b2e");
  await dark.getByRole("button", { name: "Save colour" }).click();
  await expect(page.getByText("Dark mode colour updated")).toBeVisible();

  await page.goto("/overview");
  // Light mode keeps the LOGIC ONE wordmark and white surfaces.
  await expect(page.locator("html")).not.toHaveCSS("--color-white", "#1a0b2e");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--color-white"))).toBe("#1a0b2e");
  const darkLogo = page.getByRole("banner").locator("img[src^='blob:']").first();
  await expect(darkLogo).toBeVisible();
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--color-white"))).toBe("");
});
