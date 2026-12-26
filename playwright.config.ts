import { defineConfig, devices } from "@playwright/test";
import { FIXTURE_DATA_DIR } from "./tests/e2e/fixture-data";

const PORT = Number(process.env.E2E_PORT ?? 3210);
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    // CI runs in UTC; the app must read Toronto time wherever it runs.
    timezoneId: "UTC",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    // The dataset is served one campus at a time, so the readiness probe
    // asks for the campus the app loads first.
    url: `${baseURL}/api/schedule/UTM`,
    // Pages are prerendered from the data, so this has to reach the build as
    // well as the server. The tests never see the live data/.
    env: { CLASS_FINDER_DATA_DIR: FIXTURE_DATA_DIR },
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    stdout: "pipe",
  },
});
