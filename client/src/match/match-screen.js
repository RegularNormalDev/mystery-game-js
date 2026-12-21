// The match in the menu: which settings it offers and what plays it.
import { GUESS_ROUND_FIELDS } from "../shared/round/guess-round.js";
import { text } from "../shared/texts.js";
import { playMatch } from "./play-match.js";

/** @type {import("../shared/menu/flow-screen.js").FlowScreen} */
export const MATCH_SCREEN = {
  command: "play-match",
  title: text("match.title"),
  fields: GUESS_ROUND_FIELDS,
  play: playMatch,
};
