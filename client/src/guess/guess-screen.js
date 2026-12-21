// The guess flow in the menu: which settings it offers and what plays it.
import { GUESS_ROUND_FIELDS } from "../shared/round/guess-round.js";
import { text } from "../shared/texts.js";
import { playGuess } from "./play-guess.js";

/** @type {import("../shared/menu/flow-screen.js").FlowScreen} */
export const GUESS_SCREEN = {
  command: "play-guess",
  title: text("guess.title"),
  fields: GUESS_ROUND_FIELDS,
  play: playGuess,
};
