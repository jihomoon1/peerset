import { defineConfig, devices } from "@playwright/test";
import { FIXTURE_PINS } from "./tests/helpers/fixturePins";

// E2E_PORT moves the tests off 3000 when another server is already running there;
// reuseExistingServer would otherwise run them against that other app.
const PORT = Number(process.env.E2E_PORT ?? 3000);
const BASE_URL = `http://localhost:${PORT}`;

// End-to-end tests in fixture mode (M3): the server answers SEC requests from
// tests/fixtures/sec, so these never call live SEC. Run `npm run build` first.
export default defineConfig({
  testDir: "e2e",
  testIgnore: ["smoke/**"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  globalTimeout: 10 * 60_000,
  globalSetup: "./e2e/warmup.ts",
  // All specs share one server, so its SEC limiter (600 ms between starts, ADR 0012)
  // queues their peer loads. A warm 4-peer load takes 5–6 s on its own.
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 25_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run start",
    url: BASE_URL,
    env: {
      PORT: String(PORT),
      PEERSET_SEC_FIXTURES: "1",
      PRICE_PROVIDER: "user",
      // One frozen filing per ticker (tests/helpers/fixturePins.ts).
      PEERSET_FIXTURE_ASOF: FIXTURE_PINS,
      // Test-only: every SEC URL for GM answers 429 (rate-limited state, M6). GM has
      // no saved filing, so no other test reaches it.
      PEERSET_FIXTURE_FAULTS: "GM:429",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
