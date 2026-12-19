// Shared by the module specs: each case of a module's prototype is typed as a
// command into the browser terminal, and a screenshot of the result is
// attached to the Playwright report.
import { expect, test } from "@playwright/test";

import { openTerminal, typeLine } from "./terminal-page.js";

/**
 * @typedef {object} Run
 * @property {string} args Typed after the command.
 * @property {(string | RegExp)[]} expected Lines the terminal must show.
 * @property {string} [absent] Text that must not appear.
 */
/**
 * @typedef {object} EvidenceCase
 * @property {string} id Case ID in the prototype.
 * @property {string} title
 * @property {Run[]} runs One command each, typed in order.
 */

/**
 * @param {string} id
 * @param {string} title
 * @param {string} args
 * @param {(string | RegExp)[]} expected
 * @param {string} [absent]
 * @returns {EvidenceCase}
 */
export function oneRun(id, title, args, expected, absent) {
  return { id, title, runs: [{ args, expected, absent }] };
}

/**
 * Registers one describe per kind, named "<prefix>: <kind>", and one test per
 * case, named "<ID> <title>". The PR report reads these names.
 *
 * @param {string} prefix Module name, such as item-collection.
 * @param {string} command The client command that runs a case.
 * @param {Record<string, EvidenceCase[]>} casesByKind
 */
export function defineEvidence(prefix, command, casesByKind) {
  for (const [kind, cases] of Object.entries(casesByKind)) {
    test.describe(`${prefix}: ${kind}`, () => {
      test.beforeEach(async ({ page }) => openTerminal(page));
      for (const evidenceCase of cases) {
        test(`${evidenceCase.id} ${evidenceCase.title}`, async ({
          page,
        }, testInfo) => {
          for (const run of evidenceCase.runs) {
            await typeRun(page, command, run);
          }
          await testInfo.attach(`${evidenceCase.id} evidence`, {
            body: await page.locator("#terminal").screenshot(),
            contentType: "image/png",
          });
        });
      }
    });
  }
}

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} command
 * @param {Run} run
 */
async function typeRun(page, command, { args, expected, absent }) {
  const transcript = page.locator("#transcript");
  await typeLine(page, `${command} ${args}`);
  for (const line of expected) {
    await expect(transcript).toContainText(line);
  }
  if (absent !== undefined) {
    await expect(transcript).not.toContainText(absent);
  }
}
