// Drives the browser terminal the way a person does: click, type, Enter.
// The typed shell is at /?mode=shell; plain / is the arrow-key menu.
import { expect } from "@playwright/test";

/**
 * Opens the page and waits for the shell prompt.
 *
 * @param {import("@playwright/test").Page} page
 */
export async function openTerminal(page) {
  await page.goto("/?mode=shell");
  await expect(page.locator("#transcript")).toContainText("mystery> ");
  await page.locator("#terminal").click();
}

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} line
 */
export async function typeLine(page, line) {
  await page.keyboard.type(line);
  await page.keyboard.press("Enter");
}
