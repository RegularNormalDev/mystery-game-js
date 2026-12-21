// The menu a person sees first: what this client is, then one choice per flow
// of the engine. Everything it plays is a command that also runs on its own.
import { FINAL_ANSWER_SCREEN } from "./final-answer/final-answer-screen.js";
import { GUESS_SCREEN } from "./guess/guess-screen.js";
import { GUESSING_RESPONSE_SCREEN } from "./guessing-response/guessing-response-screen.js";
import { MATCH_SCREEN } from "./match/match-screen.js";
import { runFlowScreen } from "./shared/menu/flow-screen.js";
import { BACK, runMenu } from "./shared/menu/menu-widget.js";
import { text } from "./shared/texts.js";

/** @typedef {import("./shared/terminal/key-terminal.js").KeyTerminal} KeyTerminal */
/**
 * @typedef {object} MenuSession
 * @property {import("./shared/menu/flow-screen.js").Session["makeContext"]} makeContext
 * @property {() => Promise<"exit" | "back">} runTypedShell Opens the typed command line.
 */

const HOME_MENU = {
  title: text("menu.homeTitle"),
  items: [
    { label: FINAL_ANSWER_SCREEN.title, value: FINAL_ANSWER_SCREEN },
    {
      label: GUESSING_RESPONSE_SCREEN.title,
      value: GUESSING_RESPONSE_SCREEN,
    },
    { label: GUESS_SCREEN.title, value: GUESS_SCREEN },
    { label: MATCH_SCREEN.title, value: MATCH_SCREEN },
    { label: text("menu.commandLine"), value: "shell" },
    { label: text("menu.exit"), value: "exit" },
  ],
};

/**
 * Shows the intro and the home menu until the user exits.
 *
 * @example
 * await runMenuSession(createKeyTerminal(process.stdin, process.stdout), session);
 *
 * @param {KeyTerminal} terminal
 * @param {MenuSession} session
 * @returns {Promise<void>}
 */
export async function runMenuSession(terminal, session) {
  terminal.print(text("menu.intro"));
  for (;;) {
    const choice = await runMenu(terminal, HOME_MENU);
    if (!(await openChoice(terminal, choice, session))) {
      return;
    }
  }
}

/**
 * @param {KeyTerminal} terminal
 * @param {unknown} choice An item of the home menu, or BACK or EXIT.
 * @param {MenuSession} session
 * @returns {Promise<boolean>} True to show the home menu again.
 */
async function openChoice(terminal, choice, session) {
  if (choice === "shell") {
    return (await session.runTypedShell()) === "back";
  }
  if (typeof choice !== "object") {
    return false;
  }
  return (await runFlowScreen(terminal, choice, session)) === BACK;
}
