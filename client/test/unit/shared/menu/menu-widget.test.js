import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  BACK,
  EXIT,
  renderMenu,
  renderSettings,
  runMenu,
  runSettings,
} from "../../../../src/shared/menu/menu-widget.js";
import { FakeKeyTerminal } from "../../../support/fake-key-terminal.js";

const menu = {
  title: "Pick one",
  items: [
    { label: "First", value: "first" },
    { label: "Second", value: "second" },
    { label: "Back", value: BACK },
  ],
};

const screen = {
  title: "Settings",
  fields: [
    { name: "players", label: "Players", min: 0 },
    { name: "global", label: "Global Item Set", min: 0 },
    { name: "seed", label: "Seed", min: 1, optional: true },
  ],
  actions: [
    { label: "Play", value: "play" },
    { label: "Back", value: BACK },
  ],
  values: { players: 4, global: 10, seed: undefined },
};

describe("renderMenu", () => {
  test("marks the selected item and shows the keys", () => {
    const lines = renderMenu(menu, 1);
    assert.ok(lines.includes("  First"));
    assert.ok(lines.includes("> Second"));
    assert.equal(lines[0], "Pick one");
    assert.match(lines.at(-1), /Up\/Down.*Enter.*Esc/);
  });
});

describe("runMenu", () => {
  test("Enter chooses the selected item", async () => {
    const terminal = new FakeKeyTerminal(["down", "enter"]);
    assert.equal(await runMenu(terminal, menu), "second");
  });

  test("the selection wraps at both ends", async () => {
    const up = new FakeKeyTerminal(["up", "enter"]);
    assert.equal(await runMenu(up, menu), BACK);
    const down = new FakeKeyTerminal(["down", "down", "down", "enter"]);
    assert.equal(await runMenu(down, menu), "first");
  });

  test("Escape and Backspace go back, Ctrl+C and end of input exit", async () => {
    assert.equal(await runMenu(new FakeKeyTerminal(["escape"]), menu), BACK);
    assert.equal(await runMenu(new FakeKeyTerminal(["backspace"]), menu), BACK);
    assert.equal(await runMenu(new FakeKeyTerminal(["interrupt"]), menu), EXIT);
    assert.equal(await runMenu(new FakeKeyTerminal([]), menu), EXIT);
  });

  test("other keys change nothing", async () => {
    const terminal = new FakeKeyTerminal(["x", "left", "enter"]);
    assert.equal(await runMenu(terminal, menu), "first");
  });
});

describe("renderSettings", () => {
  test("lines up the values and shows random for no seed", () => {
    const lines = renderSettings(screen, {
      row: 0,
      typing: false,
      values: screen.values,
    });
    assert.ok(lines.includes("> Players          < 4 >"));
    assert.ok(lines.includes("  Global Item Set  10"));
    assert.ok(lines.includes("  Seed             random"));
    assert.ok(lines.includes("  Play"));
  });
});

describe("runSettings", () => {
  test("Left and Right change the selected value by one", async () => {
    const terminal = new FakeKeyTerminal(["right", "right", "left", "escape"]);
    const result = await runSettings(terminal, screen);
    assert.equal(result.values.players, 5);
    assert.equal(result.outcome, BACK);
  });

  test("a value never goes below its minimum", async () => {
    const keys = ["left", "left", "left", "left", "left", "left", "escape"];
    const result = await runSettings(new FakeKeyTerminal(keys), screen);
    assert.equal(result.values.players, 0);
  });

  test("typed digits set the value, Backspace removes the last one", async () => {
    const keys = ["1", "2", "3", "backspace", "escape"];
    const result = await runSettings(new FakeKeyTerminal(keys), screen);
    assert.equal(result.values.players, 12);
  });

  test("Down, Up and Enter move between settings", async () => {
    const keys = ["down", "5", "up", "right", "enter", "6", "escape"];
    const result = await runSettings(new FakeKeyTerminal(keys), screen);
    assert.equal(result.values.global, 6);
    assert.equal(result.values.players, 5);
  });

  test("an optional value goes back to random below its minimum", async () => {
    const keys = ["down", "down", "right", "right", "left", "left", "escape"];
    const result = await runSettings(new FakeKeyTerminal(keys), screen);
    assert.equal(result.values.seed, undefined);
  });

  test("Enter on an action returns it with the values", async () => {
    const keys = ["right", "down", "down", "down", "enter"];
    const result = await runSettings(new FakeKeyTerminal(keys), screen);
    assert.equal(result.outcome, "play");
    assert.equal(result.values.players, 5);
  });

  test("does not change the values it was given", async () => {
    await runSettings(new FakeKeyTerminal(["right", "escape"]), screen);
    assert.equal(screen.values.players, 4);
  });

  test("Ctrl+C exits", async () => {
    const result = await runSettings(
      new FakeKeyTerminal(["interrupt"]),
      screen,
    );
    assert.equal(result.outcome, EXIT);
  });
});
