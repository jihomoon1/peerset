import { expect, test } from "@playwright/test";

// Home page proof: a real traced number beside the search (blueprint §6, December 25,
// 2026 revision).

test("home: the one-line heading, the search and a traced example on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Trading comps from SEC filings",
    }),
  ).toBeInViewport();
  await expect(page.getByRole("button", { name: "Look up" })).toBeInViewport();
  const example = page.getByRole("figure");
  await expect(example).toBeInViewport();
  await expect(example).toContainText("1,026.3");
  await expect(
    example.getByRole("link", { name: "0001069202-26-000096" }),
  ).toHaveAttribute("href", /sec\.gov\/Archives/);
});

test("home at 375 px: no sideways scroll, example below the search", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const search = await page
    .getByRole("button", { name: "Look up" })
    .boundingBox();
  const example = await page.getByRole("figure").boundingBox();
  expect(example!.y).toBeGreaterThan(search!.y);
});
