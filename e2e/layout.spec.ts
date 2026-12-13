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
