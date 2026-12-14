import { defineConfig } from "@playwright/test";

// Serves the production build, so the smoke test covers what actually ships.
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  use: { baseURL: "http://localhost:4173", channel: process.env.PW_CHANNEL || undefined },
  webServer: { command: "npm run build && npx vite preview --port 4173 --strictPort", url: "http://localhost:4173", reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
