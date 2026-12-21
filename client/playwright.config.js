// Two end-to-end projects: the CLI as a process, and the same CLI through the
// browser terminal that Playwright MCP also uses.
import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = 4173;

export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: true,
  // In CI the HTML report keeps the screenshots, and JUnit feeds the PR report.
  reporter: process.env.CI
    ? [
        ["list"],
        ["html", { open: "never", outputFolder: "results/e2e-html" }],
        ["junit", { outputFile: "results/e2e.xml" }],
      ]
    : "list",
  projects: [
    { name: "cli", testMatch: ["cli.spec.js", "web-server.spec.js"] },
    {
      name: "web-terminal",
      testMatch: [
        "web-terminal.spec.js",
        "final-answer.spec.js",
        "item-collection.spec.js",
        "guessing-response.spec.js",
      ],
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
