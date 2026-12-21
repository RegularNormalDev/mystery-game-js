import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { describe, test } from "node:test";

import { createKeyTerminal } from "../../../../src/shared/terminal/key-terminal.js";

/** @returns {{ terminal: ReturnType<typeof createKeyTerminal>, input: PassThrough, output: PassThrough, written: () => string }} */
function setUp() {
  const input = new PassThrough();
  const output = new PassThrough();
  let text = "";
  output.on("data", (chunk) => (text += chunk));
  return {
    terminal: createKeyTerminal(input, output),
    input,
    output,
    written: () => text,
  };
}

describe("createKeyTerminal", () => {
  test("readKey gives the keys in order, then null at the end of input", async () => {
    const { terminal, input } = setUp();
    input.end("\u001b[Bx");
    assert.equal(await terminal.readKey(), "down");
    assert.equal(await terminal.readKey(), "x");
    assert.equal(await terminal.readKey(), null);
  });

  test("a lone Escape becomes the escape key after a short wait", async () => {
    const { terminal, input } = setUp();
    input.write("\u001b");
    assert.equal(await terminal.readKey(), "escape");
  });

  test("ask echoes the typed line and applies backspace", async () => {
    const { terminal, input, written } = setUp();
    input.write("12\u007f3\r");
    assert.equal(await terminal.ask("Number: "), "13");
    assert.equal(written(), "Number: 12\b \b3\n");
  });

  test("ask gives null when input ends or the user interrupts", async () => {
    const { terminal, input } = setUp();
    input.write("4\u0003");
    assert.equal(await terminal.ask("> "), null);
    input.end();
    assert.equal(await terminal.ask("> "), null);
  });

  test("after Ctrl+C nothing more is asked, read or drawn", async () => {
    const { terminal, input, written } = setUp();
    input.write("\u00034\r\r");
    assert.equal(await terminal.ask("> "), null);
    const before = written();

    terminal.render(["> Play"]);

    assert.equal(await terminal.ask("> "), null);
    assert.equal(await terminal.readKey(), "interrupt");
    assert.equal(written(), before);
  });

  test("print writes a line", () => {
    const { terminal, written } = setUp();
    terminal.print("hello");
    assert.equal(written(), "hello\n");
  });

  test("render replaces the previous screen in place", () => {
    const { terminal, written } = setUp();
    terminal.render(["one", "two"]);
    terminal.render(["three"]);
    assert.equal(written(), "one\ntwo\n\u001b[2A\r\u001b[Jthree\n");
  });

  test("render counts the rows of lines that wrap, so none is left behind", () => {
    const { terminal, output, written } = setUp();
    output.columns = 10;
    terminal.render(["short", "a line of 20 chars!!", "x"]);
    terminal.render(["next"]);
    assert.ok(written().includes("\u001b[4A"));
  });

  test("print after a render keeps the screen: the next render starts below", () => {
    const { terminal, written } = setUp();
    terminal.render(["one"]);
    terminal.print("note");
    terminal.render(["two"]);
    assert.equal(written(), "one\nnote\ntwo\n");
  });
});
