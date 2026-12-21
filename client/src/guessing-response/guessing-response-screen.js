// The guessing response flow in the menu: which settings it offers and what plays it.
import { GUESS_ROUND_FIELDS } from "../shared/round/guess-round.js";
import { playGuessingResponse } from "./play-guessing-response.js";
import { text } from "../shared/texts.js";

/** @type {import("../shared/menu/flow-screen.js").FlowScreen} */
export const GUESSING_RESPONSE_SCREEN = {
  command: "play-guessing-response",
  title: text("guessingResponse.title"),
  fields: GUESS_ROUND_FIELDS,
  play: playGuessingResponse,
};
