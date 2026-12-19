// Lists and reads the files a check scans.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * @example
 * readSources("/repo", ["engine/src"], [".js"]); // [{ path: "engine/src/index.js", text: "…" }]
 *
 * @param {string} root The repository root.
 * @param {string[]} folders Folders under the root, scanned recursively;
 *   node_modules is skipped.
 * @param {string[]} extensions File extensions to keep, such as ".js".
 * @returns {{ path: string, text: string }[]} Paths relative to the root,
 *   sorted, so the output does not depend on the file system's order.
 */
export function readSources(root, folders, extensions) {
  return folders
    .flatMap((folder) =>
      readdirSync(join(root, folder), { recursive: true })
        .map((name) => join(folder, name))
        .filter((path) => !path.split("/").includes("node_modules"))
        .filter((path) =>
          extensions.some((extension) => path.endsWith(extension)),
        ),
    )
    .sort()
    .map((path) => ({ path, text: readFileSync(join(root, path), "utf8") }));
}
