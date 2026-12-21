// Browser terminal for the CLI. Each browser session runs bin/mystery.js, so
// Playwright MCP can drive the same client a person uses: the arrow-key menu by
// default, or the typed shell with ?mode=shell. The page sends raw keys.
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT ?? 4173);
const HOST = "127.0.0.1";
const CLI_PATH = fileURLToPath(new URL("../bin/mystery.js", import.meta.url));

/** @type {Record<string, [string, string]>} Path to [file, content type]. */
const STATIC_FILES = {
  "/": ["./index.html", "text/html; charset=utf-8"],
  "/xterm.js": ["../node_modules/@xterm/xterm/lib/xterm.js", "text/javascript"],
  "/xterm.css": ["../node_modules/@xterm/xterm/css/xterm.css", "text/css"],
};

/**
 * Server events are structured JSON, as the repository's logging rule asks.
 *
 * @param {string} event
 * @param {Record<string, unknown>} [fields]
 */
function logEvent(event, fields = {}) {
  console.log(
    JSON.stringify({ time: new Date().toISOString(), event, ...fields }),
  );
}

/**
 * @param {import("node:http").IncomingMessage} request
 * @param {import("node:http").ServerResponse} response
 */
async function serveStatic(request, response) {
  const entry = STATIC_FILES[new URL(request.url, "http://localhost").pathname];
  if (!entry) {
    response.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    return;
  }
  const body = await readFile(new URL(entry[0], import.meta.url));
  response.writeHead(200, { "content-type": entry[1] }).end(body);
}

/** @type {Record<string, string[]>} Mode to the CLI arguments. */
const MODE_ARGUMENTS = { menu: ["menu"], shell: ["shell", "--keys"] };

/**
 * @param {import("node:http").IncomingMessage} request
 * @returns {string} "shell" when asked for with ?mode=shell, else "menu".
 */
function sessionMode(request) {
  const url = new URL(request.url, "http://localhost");
  return url.searchParams.get("mode") === "shell" ? "shell" : "menu";
}

/**
 * Pipes one browser session to its own CLI process.
 *
 * @param {import("ws").WebSocket} socket
 * @param {import("node:http").IncomingMessage} request
 */
function startSession(socket, request) {
  const mode = sessionMode(request);
  const cli = spawn(process.execPath, [CLI_PATH, ...MODE_ARGUMENTS[mode]], {
    stdio: "pipe",
  });
  logEvent("session.start", { pid: cli.pid, mode });
  const forward = (chunk) => socket.send(chunk.toString());
  cli.stdout.on("data", forward);
  cli.stderr.on("data", forward);
  // Keys can arrive while the CLI is ending; an unhandled EPIPE stops the server.
  cli.stdin.on("error", (error) =>
    logEvent("session.input.error", { pid: cli.pid, message: error.message }),
  );
  socket.on("message", (message) => cli.stdin.write(message.toString()));
  socket.on("close", () => cli.kill());
  cli.on("exit", (code) => {
    logEvent("session.end", { pid: cli.pid, code });
    socket.send("\n[session ended]\n");
    socket.close();
  });
}

const server = createServer((request, response) => {
  serveStatic(request, response).catch((error) => {
    logEvent("request.error", { url: request.url, message: error.message });
    response.writeHead(500).end();
  });
});
new WebSocketServer({ server, path: "/terminal" }).on(
  "connection",
  startSession,
);
server.listen(PORT, HOST, () =>
  logEvent("server.ready", { url: `http://localhost:${PORT}` }),
);
