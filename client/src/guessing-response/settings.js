// The guessing response flow in the menu: which settings it offers and what plays it.
import {
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  SEED_FIELD,
} from "../shared/flow-screen.js";
import { playGuessingResponse } from "./play-guessing-response.js";
import { text } from "../shared/texts.js";

/** @type {import("../shared/flow-screen.js").FlowScreen} */
export const GUESSING_RESPONSE_SCREEN = {
  command: "play-guessing-response",
  title: text("guessingResponse.title"),
  fields: [
    GLOBAL_FIELD,
    PLAYERS_FIELD,
    {
      name: "final-answer-set",
      label: text("vocabulary.finalAnswerSet"),
      min: 0,
    },
    { name: "player-set", label: text("vocabulary.playerSet"), min: 0 },
    SEED_FIELD,
  ],
  play: playGuessingResponse,
};
