// Two end-to-end projects: the CLI as a process, and the same CLI through the
// browser terminal that Playwright MCP also uses.
import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = 4173;

export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: true,
  reporter: "list",
  projects: [
    { name: "cli", testMatch: "cli.spec.js" },
    {
      name: "web-terminal",
      testMatch: "web-terminal.spec.js",
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://localhost:${WEB_PORT}`,
      },
    },
  ],
  webServer: {
    command: "node web/server.js",
    url: `http://localhost:${WEB_PORT}`,
    env: { PORT: String(WEB_PORT) },
    reuseExistingServer: !process.env.CI,
  },
});
