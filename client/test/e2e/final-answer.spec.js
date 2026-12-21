// Evidence that the engine's final-answer cases hold from the client side.
// Each case of prototype/deliverable3/interaction4/final-answer is typed into
// the browser terminal as a judge command, and a screenshot of the result is
// attached to the report. The Global Item Set is 1 to 9, as in the spec.
//
// The same file also holds the final-answer flows that run the CLI as a
// process, so the module has one place in the report.
//
// W1 and W2 are the outcome of one answer, which judge prints after the
// verdict.
//
// Not reachable from a client: P1 (a partition with no Final Answer Set),
// because judge always builds one; I7 (an empty answer to outcomeOfFinalAnswer),
// because judge checks the verdict first and stops there; W3, W4 and P3
// (the outcome for the remaining players), because the engine does not export
// that function; and A1 to A4 and P4 (the action choice and the start of a
// main action), because the client has no command for startMainAction and the
// engine does not export requiredActions or activeOrPassive. The engine tests
// cover them.
import { expect, test } from "@playwright/test";

import { countLines, runCli } from "./run-cli.js";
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
      title: "a single incorrect item is Incorrect",
      correct: "1",
      finalAnswer: "2",
      expected: ["Verdict: Incorrect"],
    },
    {
      id: "W1",
      title: "the outcome of a correct answer is Won",
      correct: "1,3,9",
      finalAnswer: "1,3,9",
      expected: ["Outcome: Won"],
    },
    {
      id: "W2",
      title: "the outcome of an incorrect answer is Lost",
      correct: "1,3,9",
      finalAnswer: "1,3,8",
      expected: ["Outcome: Lost"],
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
      "a duplicate item, with more items",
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
      "item is not in the global item set",
    ),
    invalidCase(
      "I9",
      "the item check comes before the size check",
      "1,3,9",
      "99",
      "item is not in the global item set",
    ),
  ],
};

for (const [kind, cases] of Object.entries(CASES)) {
  test.describe(`final-answer: ${kind}`, () => {
    test.beforeEach(async ({ page }) => openTerminal(page));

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

test.describe("final-answer: play", () => {
  test("an invalid answer is asked again, then the match ends with one winner", async () => {
    const { stdout } = await runCli(
      ["play-final-answer", "--seed", "7"],
      "1 1 2\n4 5 6\n",
    );
    expect(stdout).toContain(
      "Invalid final answer: duplicate item. Try again.",
    );
    expect(stdout).toContain("Player 1 answers 4 5 6: Eliminated");
    expect(countLines(stdout, /^Winner: player \d+$/)).toBe(1);
  });

  test("replaying a seed with its Final Answer Set wins", async () => {
    const first = await runCli(
      ["play-final-answer", "--seed", "21"],
      "1 2 3\n",
    );
    const correct = first.stdout.match(/^Final Answer Set: (.+)$/m)[1];
    const second = await runCli(
      ["play-final-answer", "--seed", "21"],
      `${correct}\n`,
    );
    expect(second.stdout).toContain(`Player 1 answers ${correct}: Winner`);
    expect(second.stdout).toContain("Winner: player 1");
  });
});
