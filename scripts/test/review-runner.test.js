import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import { buildPrompt } from "../review/prompt.js";
import {
  REQUIRED_SECTIONS,
  describeStatus,
  parseReport,
  reportStatus,
  stampReport,
  validateReport,
} from "../review/report.js";
import { runReviewer } from "../review/run-reviewer.js";

/**
 * @param {{ verdict?: string, questions?: string[], skip?: string }} options
 * @returns {string} A report with every required section.
 */
function report({ verdict = "Approve", questions = ["None."], skip } = {}) {
  const bodies = {
    "## Verdict": verdict,
    "## Findings": "- none",
    "## Questions for the human": questions.join("\n"),
    "## Gaps between prototype and delivery": "- none",
    "## Not checked": "- e2e",
  };
  return REQUIRED_SECTIONS.filter((heading) => heading !== skip)
    .map((heading) => `${heading}\n\n${bodies[heading]}\n`)
    .join("\n");
}

describe("validateReport", () => {
  test("accepts a report with every required section", () => {
    assert.deepEqual(validateReport(report()), { valid: true, problems: [] });
  });

  test("names each missing section", () => {
    const result = validateReport(report({ skip: "## Not checked" }));
    assert.equal(result.valid, false);
    assert.deepEqual(result.problems, ["missing section: ## Not checked"]);
  });

  test("a report that approves while questions are open is not valid", () => {
    const result = validateReport(
      report({ verdict: "Approve", questions: ["- Is X fine?"] }),
    );
    assert.deepEqual(result.problems, [
      "the verdict approves while 1 question is open",
    ]);
  });
});

describe("parseReport", () => {
  test("reads the verdict word, whatever its case or the text after it", () => {
    assert.equal(
      parseReport(report({ verdict: "Changes needed: 2 findings" })).verdict,
      "changes needed",
    );
    assert.equal(
      parseReport(report({ verdict: "UNDECIDED" })).verdict,
      "undecided",
    );
    assert.equal(
      parseReport(report({ verdict: "approve" })).verdict,
      "approve",
    );
    assert.equal(
      parseReport(report({ verdict: "looks fine to me" })).verdict,
      "unknown",
    );
  });

  test("counts the open questions, and none for 'None'", () => {
    assert.equal(
      parseReport(report({ questions: ["None."] })).openQuestions,
      0,
    );
    assert.equal(
      parseReport(report({ questions: ["- None"] })).openQuestions,
      0,
    );
    assert.equal(
      parseReport(report({ questions: ["- First?", "1. Second?", "", "text"] }))
        .openQuestions,
      2,
    );
  });

  test("reads the fingerprint and reviewer from the stamp", () => {
    const stamped = stampReport(report(), {
      fingerprint: "ab12cd",
      reviewer: "agent",
    });
    assert.deepEqual(
      [parseReport(stamped).fingerprint, parseReport(stamped).reviewer],
      ["ab12cd", "agent"],
    );
    assert.equal(parseReport(report()).fingerprint, null);
  });

  test("reads the model from the stamp, and null for an old stamp", () => {
    const withModel = stampReport(report(), {
      fingerprint: "ab12cd",
      reviewer: "agent",
      model: "gemini-4-neon-high",
    });
    assert.equal(parseReport(withModel).model, "gemini-4-neon-high");
    assert.equal(parseReport(withModel).reviewer, "agent");
    const old = stampReport(report(), {
      fingerprint: "ab12cd",
      reviewer: "agent",
    });
    assert.equal(parseReport(old).model, null);
  });
});

describe("reportStatus", () => {
  const stamped = (
    options,
    stamp = { fingerprint: "ab12cd", reviewer: "agent" },
  ) => stampReport(report(options), stamp);

  test("missing when there is no report", () => {
    assert.equal(reportStatus(null, "ab12cd").state, "missing");
  });

  test("stale when the code changed after the review", () => {
    assert.equal(reportStatus(stamped(), "ffffff").state, "stale");
  });

  test("stale when the report has no stamp, since it cannot be tied to the code", () => {
    assert.equal(reportStatus(report(), "ab12cd").state, "stale");
  });

  test("invalid when the sections are wrong", () => {
    const text = stamped({ skip: "## Findings" });
    assert.equal(reportStatus(text, "ab12cd").state, "invalid");
  });

  test("fresh, and ready only when it approves with no open question", () => {
    const ready = reportStatus(stamped(), "ab12cd");
    assert.deepEqual(
      [ready.state, ready.verdict, ready.openQuestions, ready.ready],
      ["fresh", "approve", 0, true],
    );
    const open = reportStatus(
      stamped({ verdict: "Undecided", questions: ["- Is X fine?"] }),
      "ab12cd",
    );
    assert.deepEqual(
      [open.state, open.ready, open.openQuestions],
      ["fresh", false, 1],
    );
    assert.equal(
      reportStatus(stamped({ verdict: "Changes needed" }), "ab12cd").ready,
      false,
    );
  });
});

describe("buildPrompt", () => {
  test("adds the run's fingerprint and the evidence file to the reviewer's instructions", () => {
    const prompt = buildPrompt("RULES", {
      fingerprint: "ab12cd",
      evidencePath: "results/review-evidence.json",
    });
    assert.ok(prompt.startsWith("RULES"));
    assert.ok(prompt.includes("ab12cd"));
    assert.ok(prompt.includes("results/review-evidence.json"));
  });
});

describe("runReviewer", () => {
  const node = process.execPath;

  test("gives the prompt on stdin and returns what the reviewer prints", () => {
    const result = runReviewer(
      {
        command: node,
        args: ["-e", "process.stdin.pipe(process.stdout)"],
        promptVia: "stdin",
      },
      "the prompt",
      process.cwd(),
    );
    assert.deepEqual(result, { exitCode: 0, output: "the prompt" });
  });

  test("passes the model as --model before the other arguments", () => {
    const result = runReviewer(
      {
        command: "echo",
        args: ["--print"],
        promptVia: "argument",
        model: "m1",
      },
      "p",
      process.cwd(),
    );
    assert.equal(result.output, "--model m1 --print p\n");
  });

  test("gives the prompt as the last argument when asked to", () => {
    const result = runReviewer(
      {
        command: node,
        args: ["-e", "process.stdout.write(process.argv.at(-1))"],
        promptVia: "argument",
      },
      "as argument",
      process.cwd(),
    );
    assert.equal(result.output, "as argument");
  });

  test("returns the exit code of a reviewer that fails", () => {
    const result = runReviewer(
      { command: node, args: ["-e", "process.exit(3)"], promptVia: "stdin" },
      "x",
      process.cwd(),
    );
    assert.equal(result.exitCode, 3);
  });

  test("starts the reviewer again when it printed no report, up to its attempts", () => {
    const marker = join(mkdtempSync(join(tmpdir(), "runner-")), "ran");
    const script = `const fs = require("node:fs");
      if (fs.existsSync(${JSON.stringify(marker)})) process.stdout.write("## Verdict");
      else { fs.writeFileSync(${JSON.stringify(marker)}, ""); process.stdout.write("jetski: no output produced"); }`;
    const config = { command: node, args: ["-e", script], promptVia: "stdin" };
    const once = runReviewer(config, "x", process.cwd());
    assert.equal(once.output, "jetski: no output produced");
    rmSync(marker);
    const twice = runReviewer({ ...config, attempts: 2 }, "x", process.cwd());
    assert.equal(twice.output, "## Verdict");
  });

  test("says how to set the reviewer up when none is configured", () => {
    assert.throws(
      () =>
        runReviewer(
          { command: "", args: [], promptVia: "stdin" },
          "x",
          process.cwd(),
        ),
      /review\/reviewer\.json/,
    );
  });
});

describe("describeStatus", () => {
  test("says what to do for a report that cannot be used", () => {
    assert.equal(
      describeStatus({ state: "missing", ready: false, problems: [] }),
      "review: missing. Run npm run review.",
    );
    assert.match(
      describeStatus({ state: "stale", ready: false, problems: [] }),
      /stale.*npm run review/,
    );
    assert.match(
      describeStatus({
        state: "invalid",
        ready: false,
        problems: ["missing section: ## Findings"],
      }),
      /invalid \(missing section: ## Findings\)/,
    );
  });

  test("gives the verdict and the open questions of a fresh report", () => {
    const fresh = {
      state: "fresh",
      ready: false,
      problems: [],
      verdict: "undecided",
      openQuestions: 1,
    };
    assert.equal(
      describeStatus(fresh),
      "review: fresh, verdict undecided, 1 open question. Not ready.",
    );
    assert.equal(
      describeStatus({
        ...fresh,
        verdict: "approve",
        openQuestions: 0,
        ready: true,
      }),
      "review: fresh, verdict approve, 0 open questions. Ready.",
    );
  });
});
