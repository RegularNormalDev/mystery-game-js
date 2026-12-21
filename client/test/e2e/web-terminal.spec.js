// The same CLI through the browser terminal, the page Playwright MCP drives:
// the arrow-key menu at /, and the typed shell at /?mode=shell.
import { expect, test } from "@playwright/test";

import { openTerminal, typeLine } from "./terminal-page.js";

/**
 * @param {import("@playwright/test").Page} page
 * @param {...string} keys Key names, pressed one after the other.
 */
async function pressKeys(page, ...keys) {
  for (const key of keys) {
    await page.keyboard.press(key);
  }
}

/**
 * @param {import("@playwright/test").Page} page
 * @param {string | RegExp} text
 */
function expectTranscript(page, text) {
  return expect(page.locator("#transcript")).toContainText(text);
}

test.describe("typed shell", () => {
  test.beforeEach(async ({ page }) => openTerminal(page));

  test("help lists the commands", async ({ page }) => {
    await typeLine(page, "help");
    await expectTranscript(page, "scenario  Run one scenario");
  });

  test("an invalid config shows the engine's reason", async ({ page }) => {
    await typeLine(page, "scenario --global 5 --final-answer-set 5");
    await expectTranscript(
      page,
      "Reason: subset must be smaller than the global item set",
    );
  });

  test("a guessing response round ends with what was shown", async ({
    page,
  }) => {
    await typeLine(page, "play-guessing-response --seed 4");
    await expectTranscript(page, "Your response");
    await typeLine(page, "3");
    await expectTranscript(page, "Shown: 3 by player 2");
  });

  test("a guess ends with what was shown", async ({ page }) => {
    await typeLine(page, "play-guess --seed 4");
    await expectTranscript(page, "Your guess");
    await typeLine(page, "1 2 3");
    await expectTranscript(page, /Shown: /);
  });

  test("a match is played turn by turn", async ({ page }) => {
    await typeLine(page, "play-match --seed 4 --players 2");
    await expectTranscript(page, "Your turn");
    await typeLine(page, "answer 1 2 3");
    await expectTranscript(page, /Winner: player \d/);
  });

  test("a played match ends with one winner", async ({ page }) => {
    await typeLine(page, "play-final-answer --seed 7");
    await expectTranscript(page, "Your final answer");
    await typeLine(page, "4 5 6");
    await expectTranscript(page, /Winner: player \d/);
    await expect(page.locator(".xterm-rows")).toContainText("Winner: player");
  });
});

test.describe("menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expectTranscript(page, "What do you want to try?");
    await page.locator("#terminal").click();
  });

  test("shows what the client is and every flow", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await expect(transcript).toContainText("Mystery game client");
    await expect(transcript).toContainText("> Play final answer");
    await expect(transcript).toContainText("  Play guessing response");
    await expect(transcript).toContainText("  Play guess");
    await expect(transcript).toContainText("  Play match");
  });

  test("Enter twice plays a final answer match", async ({ page }) => {
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Play final answer");
    await pressKeys(page, "Enter");
    await expectTranscript(page, "Your final answer");
    await typeLine(page, "4 5 6");
    await expectTranscript(page, /Winner: player \d/);
    await expectTranscript(page, "Repeat: mystery play-final-answer");
  });

  test("the arrows change a setting of the guessing response flow", async ({
    page,
  }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(page, "ArrowDown", "Enter", "ArrowDown", "Enter");
    await expect(transcript).toContainText("Play guessing response: settings");
    await pressKeys(page, "ArrowDown", "ArrowDown", "ArrowDown", "ArrowRight");
    await expect(transcript).toContainText("> Player Set  < 2 >");
    await pressKeys(page, "Escape");
    await expect(transcript).toContainText("Player Set 2");
  });

  test("an invalid size shows the engine's reason", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(
      page,
      "Enter",
      "ArrowDown",
      "Enter",
      "ArrowDown",
      "ArrowDown",
    );
    await page.keyboard.type("1");
    await pressKeys(page, "Escape", "Enter");
    await expect(transcript).toContainText(
      "Cannot play: at least 2 players are needed",
    );
  });

  test("the third item plays a guess", async ({ page }) => {
    await pressKeys(page, "ArrowDown", "ArrowDown", "Enter", "Enter");
    await expectTranscript(page, "Your guess");
    await typeLine(page, "1 2 3");
    await expectTranscript(page, "Repeat: mystery play-guess --global 10");
  });

  test("Debug is off until turned on in Settings", async ({ page }) => {
    const transcript = page.locator("#transcript");
    await pressKeys(page, "ArrowDown", "ArrowDown", "Enter");
    await expect(transcript).toContainText("Debug off");
    await pressKeys(
      page,
      "ArrowDown",
      "Enter",
      "ArrowUp",
      "ArrowUp",
      "ArrowUp",
    );
    await pressKeys(page, "ArrowRight", "ArrowDown", "Enter");
    await expect(transcript).toContainText('"event":"play.start"');
  });

  test("Command line opens the typed shell", async ({ page }) => {
    await pressKeys(
      page,
      "ArrowDown",
      "ArrowDown",
      "ArrowDown",
      "ArrowDown",
      "Enter",
    );
    await expectTranscript(page, "mystery> ");
    await typeLine(page, "help");
    await expectTranscript(page, "Commands:");
  });
});
