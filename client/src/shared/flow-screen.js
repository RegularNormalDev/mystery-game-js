// The screen of one flow in the menu: Play with the current settings, change
// the settings, or go back. Each flow supplies only data (see FlowScreen).
import { defaultOptions } from "./arguments.js";
import { BACK, EXIT, runMenu, runSettings } from "./menu.js";
import { createRandomSource } from "./random-source.js";
import { text } from "./texts.js";

/** @typedef {import("./commands.js").CommandContext} CommandContext */
/** @typedef {import("./commands.js").Terminal} Terminal */
/** @typedef {import("./key-terminal.js").KeyTerminal} KeyTerminal */
/** @typedef {import("./menu.js").SettingField} SettingField */
/**
 * What a flow tells the menu.
 *
 * @typedef {object} FlowScreen
 * @property {string} command Name of the command that plays it, such as play-final-answer.
 * @property {string} title
 * @property {SettingField[]} fields Names are option names of the command line.
 * @property {(options: import("./arguments.js").CommandOptions, context: CommandContext) => Promise<void> | void} play
 */
/**
 * @typedef {object} Session
 * @property {(seed: number, terminal: KeyTerminal) => CommandContext} makeContext
 */

/** Fields every flow has. */
export const GLOBAL_FIELD = {
  name: "global",
  label: text("vocabulary.globalItemSet"),
  min: 0,
};
export const PLAYERS_FIELD = {
  name: "players",
  label: text("vocabulary.players"),
  min: 0,
};
export const SEED_FIELD = {
  name: "seed",
  label: text("vocabulary.seed"),
  min: 1,
  optional: true,
};

const SEED_LIMIT = 999999;

/**
 * Runs the flow's screen until the user goes back or exits.
 *
 * @example
 * await runFlowScreen(terminal, FINAL_ANSWER_SCREEN, session); // BACK or EXIT
 *
 * @param {KeyTerminal} terminal
 * @param {FlowScreen} flow
 * @param {Session} session
 * @returns {Promise<symbol>} BACK or EXIT.
 */
export async function runFlowScreen(terminal, flow, session) {
  let values = startingValues(flow);
  for (;;) {
    let choice = await runMenu(terminal, flowMenu(flow, values));
    if (choice === "settings") {
      ({ values, choice } = await editSettings(terminal, flow, values));
    }
    if (choice === "play") {
      await playFlow(terminal, flow, values, session);
    } else if (choice === BACK || choice === EXIT) {
      return choice;
    }
  }
}

/**
 * @param {KeyTerminal} terminal
 * @param {FlowScreen} flow
 * @param {Record<string, number | undefined>} values
 * @returns {Promise<{ values: Record<string, number | undefined>, choice: unknown }>}
 *   Back from the settings returns to the flow menu, so it is no choice at all.
 */
async function editSettings(terminal, flow, values) {
  const edited = await runSettings(terminal, settingsScreen(flow, values));
  const choice = edited.outcome === BACK ? "stay" : edited.outcome;
  return { values: edited.values, choice };
}

/**
 * The command line that repeats a match or a round, for a bug report or an automated test.
 *
 * @example
 * formatRepeatCommand("play-final-answer", ["global", "players"], { global: 10, players: 4, seed: 7 });
 * // "mystery play-final-answer --global 10 --players 4 --seed 7"
 *
 * @param {string} command
 * @param {string[]} names Option names, in the order to show.
 * @param {Record<string, unknown>} options
 * @returns {string}
 */
export function formatRepeatCommand(command, names, options) {
  const flags = names.map((name) => `--${name} ${options[name]}`);
  return ["mystery", command, ...flags].join(" ");
}

/**
 * @param {FlowScreen} flow
 * @returns {Record<string, number | undefined>}
 */
function startingValues(flow) {
  const defaults = defaultOptions(false);
  return Object.fromEntries(
    flow.fields.map(({ name }) => [name, defaults[name]]),
  );
}

/**
 * @param {FlowScreen} flow
 * @param {Record<string, number | undefined>} values
 * @returns {import("./menu.js").Menu}
 */
function flowMenu(flow, values) {
  return {
    title: flow.title,
    details: [summarize(flow, values)],
    items: [
      { label: text("menu.play"), value: "play" },
      { label: text("menu.settings"), value: "settings" },
      { label: text("menu.backToMain"), value: BACK },
    ],
  };
}

/**
 * @param {FlowScreen} flow
 * @param {Record<string, number | undefined>} values
 * @returns {string}
 */
function summarize(flow, values) {
  return flow.fields
    .map(({ label, name }) => `${label} ${values[name] ?? text("menu.random")}`)
    .join(" · ");
}

/**
 * @param {FlowScreen} flow
 * @param {Record<string, number | undefined>} values
 * @returns {import("./menu.js").SettingsScreen}
 */
function settingsScreen(flow, values) {
  return {
    title: text("menu.settingsTitle", { title: flow.title }),
    fields: flow.fields,
    actions: [
      { label: text("menu.playWithSettings"), value: "play" },
      { label: text("menu.backTo", { title: flow.title }), value: BACK },
    ],
    values,
  };
}

/**
 * Plays one match or round. With no seed set, one is drawn so it can be repeated.
 *
 * @param {KeyTerminal} terminal
 * @param {FlowScreen} flow
 * @param {Record<string, number | undefined>} values
 * @param {Session} session
 * @returns {Promise<void>}
 */
async function playFlow(terminal, flow, values, session) {
  const seed = values.seed ?? createRandomSource(undefined)(1, SEED_LIMIT);
  const options = { ...defaultOptions(false), ...values, seed };
  await flow.play(options, session.makeContext(seed, terminal));
  const names = [
    ...flow.fields.map(({ name }) => name).filter((name) => name !== "seed"),
    "seed",
  ];
  const command = formatRepeatCommand(flow.command, names, options);
  terminal.print(text("menu.repeat", { command }));
}
