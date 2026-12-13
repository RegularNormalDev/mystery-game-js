// The same CLI through the browser terminal, the page Playwright MCP drives.
import { expect, test } from "@playwright/test";

import { openTerminal, typeLine } from "./terminal-page.js";

test.beforeEach(async ({ page }) => openTerminal(page));

test("help lists the commands", async ({ page }) => {
  await typeLine(page, "help");
  await expect(page.locator("#transcript")).toContainText(
    "scenario  Run one scenario",
  );
});

test("an invalid config shows the engine's reason", async ({ page }) => {
  await typeLine(page, "scenario --global 5 --subset 5");
  await expect(page.locator("#transcript")).toContainText(
    "Reason: subset must be smaller than the global set",
  );
});

test("a played match ends with one winner", async ({ page }) => {
  await typeLine(page, "play --seed 7");
  await expect(page.locator("#transcript")).toContainText("Your answer");
  await typeLine(page, "4 5 6");
  await expect(page.locator("#transcript")).toContainText(/Winner: player \d/);
  await expect(page.locator(".xterm-rows")).toContainText("Winner: player");
});
