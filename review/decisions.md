# Decisions of the human

Answers the human gave to the reviewer's questions, and calls they made about the delivery. The reviewer reads this file and does not raise these points again. Add an entry when you answer a question; the reviewer's report and `results/review-evidence.json` name what was asked.

Format: `- [date] [module or area] decision. Why, if it matters.`

- [2026-12-17] [item-collection] P1 and P2 are reached from the client with `partition --items`, which gives the engine the Global Item Set as written. Why: `--global` builds the set from a size, so the duplicate of P2 could not be typed, and P1 reached the config builder's check, not item-collection's own.
- [2026-12-17] [final-answer] P1 (a Final Answer Set that is not in the Global Item Set) is unreachable from the client, because `judge` always builds a set that holds it. Engine test only.
- [2026-12-17] [item-collection, guessing-response] T8 and T12 (the inputs are unchanged after the call) are unreachable from the client, because no output can show a value after the call. Engine tests only.
- [2026-12-17] [guessing-response] T11 and P1 are reached from the client with `respond --responder N`, which says which player answers.
- [2026-12-17] [final-answer] W1 and W2 have client evidence through the outcome that `judge` prints. W3, W4 and P3 are engine only: `outcomeForRemainingPlayers` is not part of the engine's public API.
- [2026-12-17] [turn-flow] Turn-flow functions change the state objects they receive (turn order, match, round) and return the same object, as the prototype's pseudocode says. Only item sets, guesses and partitions are never changed.
- [2026-12-18] [final-answer] I7 (an empty answer given to `outcomeOfFinalAnswer`) is unreachable from the client: `judge` evaluates the verdict first and stops on an empty answer, so the client case would only repeat I3. Engine test only. Why: the engine test is the evidence that matters; the client is not reordered for one case.
- [2026-12-21] [final-answer] A1 to A4 and P4 are engine only. The client cannot call `startMainAction`, `requiredActions` or `activeOrPassive`, and the client evidence is a demo, not a mirror of every engine case. Why: adding a client command only to show internal helpers would add code for the review alone.
- [2026-12-21] [guessing-response] A1 to A8 and P2 are engine only, for the same reason: `activeOrPassive`, `automaticMove` and `requiredActions` are not part of the public API, and P2 only checks an assert of `startMainAction`.
