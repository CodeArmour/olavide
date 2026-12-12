import { defineConfig } from "@playwright/test";

const database =
  process.env.DATABASE_URL ??
  "mysql://hackathon:hackathon@127.0.0.1:3307/cohabs_mock";
if (!["127.0.0.1", "localhost"].includes(new URL(database).hostname)) {
  throw new Error(
    "Browser tests reset demo data. DATABASE_URL must point to local test MySQL.",
  );
}
process.env.DATABASE_URL = database;
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: [
    "golden-path.spec.ts",
    "reset-after-demo.spec.ts",
    "responsive.spec.ts",
    "accessibility.spec.ts",
    "overview-access.spec.ts",
    "transfer-review-access.spec.ts",
    "saved-pool-access.spec.ts",
  ],
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:3212",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15000,
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3212",
    url: "http://127.0.0.1:3212/api/health",
    reuseExistingServer: false,
    timeout: 120000,
    env: { DATABASE_URL: database },
  },
});
