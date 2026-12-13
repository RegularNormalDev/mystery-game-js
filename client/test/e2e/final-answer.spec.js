// Evidence that the engine's final-answer cases hold from the client side.
// Each case of prototype/deliverable1/interaction5/final-answer is typed into
// the browser terminal as a judge command, and a screenshot of the result is
// attached to the report.
//
// Not reachable from a client: W3, W4 and P3 use resolveLastRemaining, which
// the engine keeps internal. They are covered by engine/test/final-answer.test.js,
// and W3 also by the play test where the last player left wins.
import { expect, test } from "@playwright/test";

import { openTerminal, typeLine } from "./terminal-page.js";

const NO_RESULT = /(Verdict|Outcome):/;

/**
 * @typedef {object} FinalAnswerCase
 * @property {string} id Case ID in the prototype.
 * @property {string} title
 * @property {string} correct Typed as --correct.
 * @property {string} finalAnswer Typed as --final-answer; [] is empty.
 * @property {string[]} expected Lines the terminal must show.
 * @property {boolean} [noResult] True when no verdict or outcome may appear.
 */

/** @type {Record<string, FinalAnswerCase[]>} */
const CASES = {
  "game results": [
    {
      id: "T1",
      title: "a correct answer is Correct",
      correct: "1,3,9",
      finalAnswer: "1,3,9",
      expected: ["Verdict: Correct"],
    },
    {
      id: "T2",
      title: "the order is ignored",
      correct: "1,3,9",
      finalAnswer: "9,1,3",
      expected: ["Verdict: Correct"],
    },
    {
      id: "T3",
      title: "one missing item is Incorrect",
      correct: "1,3,9",
      finalAnswer: "1,3,8",
      expected: ["Verdict: Incorrect"],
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
    {
      id: "W1",
      title: "a correct answer wins",
      correct: "1,3,9",
      finalAnswer: "1,3,9",
      expected: ["Outcome: Won"],
    },
    {
      id: "W2",
      title: "an incorrect answer loses",
      correct: "1,3,9",
      finalAnswer: "1,3,8",
      expected: ["Outcome: Lost"],
    },
  ],
  "invalid input": [
    {
      id: "I1",
      title: "a shorter answer is invalid",
      correct: "1,3,9",
      finalAnswer: "1,3",
      expected: ["Invalid answer: size differs from the correct collection"],
    },
    {
      id: "I2",
      title: "a longer answer is invalid",
      correct: "1,3,9",
      finalAnswer: "1,3,9,5",
      expected: ["Invalid answer: size differs from the correct collection"],
    },
    {
      id: "I3",
      title: "an empty answer is invalid",
      correct: "1,3,9",
      finalAnswer: "[]",
      expected: ["Invalid answer: empty answer"],
    },
    {
      id: "I4",
      title: "a duplicate item is invalid",
      correct: "1,3,9",
      finalAnswer: "1,1,3",
      expected: ["Invalid answer: duplicate item"],
    },
    {
      id: "I5",
      title:
        "a duplicate item is invalid even at the right count of distinct items",
      correct: "1,3,9",
      finalAnswer: "1,1,3,9",
      expected: ["Invalid answer: duplicate item"],
    },
    {
      id: "I6",
      title: "an empty answer to a single item is invalid",
      correct: "1",
      finalAnswer: "[]",
      expected: ["Invalid answer: empty answer"],
    },
    {
      id: "I7",
      title: "an invalid answer has no outcome",
      correct: "1,3,9",
      finalAnswer: "[]",
      expected: ["Invalid answer: empty answer"],
      noResult: true,
    },
  ],
  "precondition failures": [
    {
      id: "P1",
      title: "an empty correct collection fails its precondition",
      correct: "[]",
      finalAnswer: "1",
      expected: [
        "Precondition failed: the correct collection must not be empty",
      ],
    },
    {
      id: "P2",
      title: "a correct collection with a duplicate fails its precondition",
      correct: "1,1,3",
      finalAnswer: "1,3,9",
      expected: [
        "Precondition failed: the correct collection must not contain duplicates",
      ],
    },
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
    `judge --correct ${correct} --final-answer ${finalAnswer}`,
  );
  for (const line of expected) {
    await expect(transcript).toContainText(line);
  }
  if (noResult) {
    await expect(transcript).not.toContainText(NO_RESULT);
  }
}
