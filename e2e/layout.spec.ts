import { expect, test } from "@playwright/test";

// Table-first layout (docs/superpowers/specs/2026-12-08-table-first-design.md).

test("1280×850: the target's row and price box are on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/c/LII");
  await expect(page.getByText(/4 of 4 peers loaded/)).toBeVisible();
  await expect(page.getByLabel("LII price (USD)")).toBeInViewport();
  await expect(
    page.getByRole("row").filter({ hasText: "Target" }),
  ).toBeInViewport();
});

test("paste and autofill open on demand and keep what was typed", async ({
  page,
}) => {
  await page.goto("/c/LII");
  const toggle = page.getByRole("button", {
    name: "Paste or auto-fill prices",
  });
  const paste = page.getByLabel(/^Paste prices/);
  await expect(paste).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await paste.fill("LII, 500");
  await toggle.click();
  await expect(paste).toBeHidden();
  await toggle.click();
  await expect(paste).toHaveValue("LII, 500");
});

test("the price bar keeps the paste result in view while its panel is closed", async ({
  page,
}) => {
  await page.goto("/c/LII");
  const toggle = page.getByRole("button", {
    name: "Paste or auto-fill prices",
  });
  await toggle.click();
  await page.getByLabel(/^Paste prices/).fill("ZZZZ, 4");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await toggle.click();
  await expect(page.getByText("Paste not used: ZZZZ, 4")).toBeVisible();
  await page.getByRole("button", { name: "Show details" }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
});

test("keyboard users can jump past the table", async ({ page }) => {
  await page.goto("/c/LII");
  const jumps = page.getByRole("navigation", { name: "On this page" });
  await expect(jumps.getByRole("link", { name: "Peers" })).toHaveAttribute(
    "href",
    "#peer-panel-heading",
  );
  await jumps.getByRole("link", { name: "Company detail" }).focus();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip past the table" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#implied-heading$/);
});

test("a link to the analysis can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/c/LII?px=LII:500&pxdate=2026-10-26");
  await page
    .getByRole("button", { name: "Copy link to this analysis" })
    .click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("/c/LII?");
  expect(copied).toContain("px=LII");
});
