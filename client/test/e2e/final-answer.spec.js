// Evidence that the engine's final-answer cases hold from the client side.
// Each case of prototype/deliverable2/interaction5/final-answer is typed into
// the browser terminal as a judge command, and a screenshot of the result is
// attached to the report. The Global Item Set is 1 to 9, as in the spec.
//
// Not reachable from a client: P1 (a partition with no Final Answer Set),
// because judge always builds one. It is covered by the engine tests.
import { expect, test } from "@playwright/test";

import { openTerminal, typeLine } from "./terminal-page.js";

const GLOBAL_SIZE = 9;
const NO_RESULT = /(Verdict|Outcome):/;

/**
 * @typedef {object} FinalAnswerCase
 * @property {string} id Case ID in the prototype.
 * @property {string} title
 * @property {string} correct Typed as --correct: the items of the Final Answer Set.
 * @property {string} finalAnswer Typed as --final-answer; [] is empty.
 * @property {string[]} expected Lines the terminal must show.
 * @property {boolean} [noResult] True when no verdict or outcome may appear.
 */

/**
 * An answer that cannot be judged shows the engine's reason and no result.
 *
 * @param {string} id
 * @param {string} title
 * @param {string} correct
 * @param {string} finalAnswer
 * @param {string} reason
 * @returns {FinalAnswerCase}
 */
function invalidCase(id, title, correct, finalAnswer, reason) {
  return {
    id,
    title,
    correct,
    finalAnswer,
    expected: [`Invalid answer: ${reason}`],
    noResult: true,
  };
}

/** @type {Record<string, FinalAnswerCase[]>} */
const CASES = {
  "game results": [
    {
      id: "T1",
      title: "a correct answer is Correct and Won",
      correct: "1,3,9",
      finalAnswer: "1,3,9",
      expected: ["Verdict: Correct", "Outcome: Won"],
    },
    {
      id: "T2",
      title: "the order is ignored",
      correct: "1,3,9",
      finalAnswer: "9,1,3",
      expected: ["Verdict: Correct", "Outcome: Won"],
    },
    {
      id: "T3",
      title: "one missing item is Incorrect and Lost",
      correct: "1,3,9",
      finalAnswer: "1,3,8",
      expected: ["Verdict: Incorrect", "Outcome: Lost"],
    },
    {
      id: "T4",
      title: "a single correct item is Correct",
      correct: "1",
      finalAnswer: "1",
      expected: ["Verdict: Correct"],
    },
    {
      id: "T5",
      title: "a single wrong item is Incorrect",
      correct: "1",
      finalAnswer: "2",
      expected: ["Verdict: Incorrect"],
    },
  ],
  "invalid input": [
    invalidCase(
      "I1",
      "a shorter answer",
      "1,3,9",
      "1,3",
      "size differs from the Final Answer Set",
    ),
    invalidCase(
      "I2",
      "a longer answer",
      "1,3,9",
      "1,3,9,5",
      "size differs from the Final Answer Set",
    ),
    invalidCase("I3", "an empty answer", "1,3,9", "[]", "empty answer"),
    invalidCase("I4", "a duplicate item", "1,3,9", "1,1,3", "duplicate item"),
    invalidCase(
      "I5",
      "a duplicate item at the right size",
      "1,3,9",
      "1,1,3,9",
      "duplicate item",
    ),
    invalidCase(
      "I6",
      "an empty answer to a single item",
      "1",
      "[]",
      "empty answer",
    ),
    invalidCase(
      "I8",
      "an item outside the Global Item Set",
      "1,3,9",
      "1,3,99",
      "item is not in the global set",
    ),
    invalidCase(
      "I9",
      "the item check comes before the size check",
      "1,3,9",
      "99",
      "item is not in the global set",
    ),
  ],
};

test.beforeEach(async ({ page }) => openTerminal(page));

for (const [kind, cases] of Object.entries(CASES)) {
  test.describe(`final-answer: ${kind}`, () => {
    for (const finalAnswerCase of cases) {
      test(`${finalAnswerCase.id} ${finalAnswerCase.title}`, async ({
        page,
      }, testInfo) => {
        await judgeInTerminal(page, finalAnswerCase);
        await testInfo.attach(`${finalAnswerCase.id} evidence`, {
          body: await page.locator("#terminal").screenshot(),
          contentType: "image/png",
        });
      });
    }
  });
}

/**
 * @param {import("@playwright/test").Page} page
 * @param {FinalAnswerCase} finalAnswerCase
 */
async function judgeInTerminal(
  page,
  { correct, finalAnswer, expected, noResult },
) {
  const transcript = page.locator("#transcript");
  await typeLine(
    page,
    `judge --global ${GLOBAL_SIZE} --correct ${correct} --final-answer ${finalAnswer}`,
  );
  for (const line of expected) {
    await expect(transcript).toContainText(line);
  }
  if (noResult) {
    await expect(transcript).not.toContainText(NO_RESULT);
  }
}
