import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../api/test",
  testMatch: [
    "uc08-checkin.spec.ts",
    "uc08-extra.spec.ts",
    "uc08-final.spec.ts",
    "uc08-final-extra.spec.ts",
  ],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4000",
    trace: "retain-on-failure",
  },
});
