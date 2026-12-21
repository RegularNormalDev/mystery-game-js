// The web server on its own port, so a crash here does not stop other tests.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";
import { WebSocket } from "ws";

const PORT = 4174;
const SERVER_PATH = fileURLToPath(
  new URL("../../web/server.js", import.meta.url),
);

/**
 * Opens one typed shell, types "exit" and keeps typing while it ends.
 *
 * @returns {Promise<void>} Once the session is closed.
 */
function typeWhileSessionEnds() {
  const socket = new WebSocket(`ws://127.0.0.1:${PORT}/terminal?mode=shell`);
  return new Promise((resolve) => {
    socket.on("error", resolve);
    socket.on("close", resolve);
    socket.once("message", () => {
      socket.send("exit\r");
      const typing = setInterval(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          clearInterval(typing);
          return;
        }
        socket.send("x".repeat(100_000));
      }, 1);
    });
  });
}

test("input arriving as a session ends does not stop the server", async () => {
  const server = spawn(process.execPath, [SERVER_PATH], {
    env: { ...process.env, PORT: String(PORT) },
  });
  try {
    await once(server.stdout, "data");
    server.stdout.resume();
    for (let session = 0; session < 5; session += 1) {
      await typeWhileSessionEnds();
    }
    expect(server.exitCode).toBeNull();
  } finally {
    server.kill();
  }
});
