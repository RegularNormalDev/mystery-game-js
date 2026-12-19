// The final answer flow in the menu: which settings it offers and what plays it.
import {
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  SEED_FIELD,
} from "../shared/flow-screen.js";
import { playFinalAnswerMatch } from "./play-final-answer.js";
import { text } from "../shared/texts.js";

/** @type {import("../shared/flow-screen.js").FlowScreen} */
export const FINAL_ANSWER_SCREEN = {
  command: "play-final-answer",
  title: text("finalAnswer.title"),
  fields: [
    GLOBAL_FIELD,
    {
      name: "final-answer-set",
      label: text("vocabulary.finalAnswerSet"),
      min: 0,
    },
    PLAYERS_FIELD,
    SEED_FIELD,
  ],
  play: playFinalAnswerMatch,
};
