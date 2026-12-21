// Reads a stream of keyboard bytes into a queue of keys that menus take one at
// a time. On a real terminal it switches on raw mode; a pipe needs nothing.
import { createKeyParser } from "./key-reader.js";

/** @typedef {import("./key-reader.js").Key} Key */
/** @typedef {import("node:stream").Readable & { isTTY?: boolean, setRawMode?: (raw: boolean) => void }} KeyInput */
/**
 * @typedef {object} KeyQueue
 * @property {() => Promise<Key | null>} next Null at end of input.
 * @property {() => void} close Stops reading and leaves raw mode.
 */

const LONE_ESCAPE_WAIT_MS = 30;

/**
 * @example
 * const keys = createKeyQueue(process.stdin);
 * const key = await keys.next(); // "up", "enter", "7", ...
 * keys.close();
 *
 * @param {KeyInput} input
 * @returns {KeyQueue}
 */
export function createKeyQueue(input) {
  const queue = createQueue();
  const feeder = createFeeder(createKeyParser(), queue);
  input.setEncoding?.("utf8");
  input.on("data", feeder.data);
  input.on("end", feeder.end);
  if (input.isTTY) {
    input.setRawMode(true);
  }
  return {
    next: queue.next,
    close: () => stopReading(input, feeder),
  };
}

/**
 * @param {KeyInput} input
 * @param {ReturnType<typeof createFeeder>} feeder
 */
function stopReading(input, feeder) {
  feeder.stop();
  input.off("data", feeder.data);
  input.off("end", feeder.end);
  if (input.isTTY) {
    input.setRawMode(false);
  }
  input.pause();
}

/**
 * Keys wait here until a reader asks; a reader waits here until a key comes.
 *
 * @returns {{ push: (key: Key) => void, next: () => Promise<Key | null>, end: () => void }}
 */
function createQueue() {
  const keys = [];
  const readers = [];
  let ended = false;
  return {
    push: (key) => (readers.length > 0 ? readers.shift()(key) : keys.push(key)),
    next: () => takeKey(keys, readers, () => ended),
    end: () => {
      ended = true;
      readers.splice(0).forEach((resolve) => resolve(null));
    },
  };
}

/**
 * @param {Key[]} keys
 * @param {((key: Key | null) => void)[]} readers
 * @param {() => boolean} isEnded
 * @returns {Promise<Key | null>}
 */
function takeKey(keys, readers, isEnded) {
  if (keys.length > 0) {
    return Promise.resolve(keys.shift());
  }
  if (isEnded()) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => readers.push(resolve));
}

/**
 * Feeds input chunks to the parser. A lone Escape is only an Escape when
 * nothing follows it, so the feeder waits a moment before flushing it.
 *
 * @param {import("./key-reader.js").KeyParser} parser
 * @param {ReturnType<typeof createQueue>} queue
 * @returns {{ data: (chunk: unknown) => void, end: () => void, stop: () => void }}
 */
function createFeeder(parser, queue) {
  let timer;
  const flush = () => parser.flush().forEach(queue.push);
  return {
    data: (chunk) => {
      clearTimeout(timer);
      parser.feed(String(chunk)).forEach(queue.push);
      if (parser.isWaiting()) {
        timer = setTimeout(flush, LONE_ESCAPE_WAIT_MS);
      }
    },
    end: () => {
      clearTimeout(timer);
      flush();
      queue.end();
    },
    stop: () => clearTimeout(timer),
  };
}
