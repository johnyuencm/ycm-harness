import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The seams are the two scripts as the host runs them: payload, arguments, environment and files in; stdout, stderr and
// exit code out. A test never reads the state files to check a result: the next stop shows it.
const scripts = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "plugin", "scripts");
const SESSION_VARS = ["CLAUDE_CODE_SESSION_ID", "CODEX_SESSION_ID", "CODEX_THREAD_ID", "CURSOR_CONVERSATION_ID", "ANTIGRAVITY_CONVERSATION_ID"];

type Output = { decision?: string; reason?: string; systemMessage?: string; followup_message?: string };

const table = (...rows: string[]) =>
  ["# Weak points", "", "| Id | State | What the receiver meets | Details |", "|---|---|---|---|", ...rows, ""].join("\n");

/** A temp home and project. No run gets the real home, or the session of the agent that runs these tests. */
class World {
  constructor(readonly root: string) {}
  /** What the last Stop hook wrote on stderr: the only place for a notice in Cursor and Antigravity. */
  stderr = "";

  env(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {
      ...process.env, YCM_HARNESS_HOME: path.join(this.root, "home"), YCM_HARNESS_CLI: path.join(this.root, "quiet-cli.mjs"),
    };
    for (const name of [...SESSION_VARS, "YCM_NOTES_CHECK", "YCM_WEAK_POINTS_CHECK"]) delete env[name];
    return { ...env, ...extra };
  }

  async write(name: string, text: string): Promise<string> {
    const file = path.join(this.root, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text, "utf8");
    return file;
  }

  /** The agent runs the link command in its shell. */
  link(args: string[], { session = "s1", cwd = this.root, env = {} as NodeJS.ProcessEnv } = {}) {
    return spawnSync(process.execPath, [path.join(scripts, "weak-points.mjs"), ...args], {
      cwd, encoding: "utf8", env: this.env({ CLAUDE_CODE_SESSION_ID: session, ...env }),
    });
  }

  /** The host runs the Stop hook. */
  stop(payload: Record<string, unknown> = {}, { cwd = this.root, env = {} as NodeJS.ProcessEnv } = {}): Output {
    const run = spawnSync(process.execPath, [path.join(scripts, "stop-hook.mjs")], {
      cwd, encoding: "utf8", env: this.env(env),
      input: JSON.stringify({ session_id: "s1", cwd, hook_event_name: "Stop", stop_hook_active: false, ...payload }),
    });
    assert.equal(run.status, 0, run.stderr);
    this.stderr = run.stderr;
    return JSON.parse(run.stdout) as Output;
  }
}

function worldTest(name: string, fn: (world: World) => Promise<void>) {
  test(name, async () => {
    const world = new World(await fs.mkdtemp(path.join(os.tmpdir(), "ch-weak-points-")));
    try {
      await world.write("quiet-cli.mjs", 'process.stdout.write("{}");');
      await fn(world);
    } finally {
      await fs.rm(world.root, { recursive: true, force: true });
    }
  });
}

worldTest("an open row of the linked list blocks the stop and says what the receiver meets", async (world) => {
  const list = await world.write("repo/weak-points.md", table("| W1 | open | The start button does nothing on a phone. | |"));
  assert.deepEqual(world.stop(), {}, "no list is linked yet");

  const link = world.link([list]);
  assert.equal(link.status, 0, link.stderr);

  const { decision, reason } = world.stop();
  assert.equal(decision, "block");
  assert.match(reason!, /weak-points\.md/);
  assert.match(reason!, /^- W1 \(open\): The start button does nothing on a phone\.$/m);
});

/** The rows that a block names, one line for each. */
const named = (output: Output) => (output.reason ?? output.followup_message ?? "").split("\n").filter((line) => line.startsWith("- "));

const SETTLED = [
  "| W1 | in work | The map is blank for 5 s. | Who: the loader worker. Back: its final report. |",
  "| W2 | later | The export has no header. | Reason: it needs the new file format. Issue: https://github.com/o/r/issues/12. Back: when issue 12 closes. |",
  "| W3 | Fixed | The page closes when you go back. | **Proof:** commit abc1234. |",
  "| W4 | fixed | 地圖是空白的。 | Proof: 已修復，見圖片。 |",
  "| W5 | later | 沒有標題。 | Reason: later，要等新格式。 Issue: https://github.com/o/r/issues/13. Back: soon，等 W2 完成。 |",
  "| W6 | in work | The save is slow. | Who: the save worker. Back: next time the worker reports. |",
];

worldTest("rows in work, later and fixed permit the stop when each part is there", async (world) => {
  world.link([await world.write("list.md", table(...SETTLED))]);
  assert.equal(world.stop().decision, undefined);
});

worldTest("a row that has not each part of its state counts as open, and the block names the part", async (world) => {
  const url = "https://github.com/o/r/issues/12";
  const rows: Array<[string, string]> = [
    ["| A1 | in work | One. | Back: its final report. |", "- A1 (in work without Who): One."],
    ["| A2 | in work | Two. | Who: the loader worker. Back: |", "- A2 (in work without Back): Two."],
    [`| A3 | later | Three. | Issue: ${url}. Back: next month. |`, "- A3 (later without Reason): Three."],
    ["| A4 | later | Four. | Reason: lower priority. Back: next month. |", "- A4 (later without Issue): Four."],
    ["| A5 | later | Five. | Reason: lower priority. Issue: #12. Back: next month. |", "- A5 (later without Issue): Five."],
    [`| A6 | later | Six. | Reason: lower priority. Issue: ${url} |`, "- A6 (later without Back): Six."],
    ["| A7 | later | Seven. | |", "- A7 (later without Reason, Issue, Back): Seven."],
    ["| A8 | fixed | Eight. | It works now. |", "- A8 (fixed without Proof): Eight."],
    ["| A9 | fixed | Nine. | Proof: - |", "- A9 (fixed without Proof): Nine."],
    ["| A10 | fixed | Ten. | Proof: TBD. |", "- A10 (fixed without Proof): Ten."],
    ["| A11 | in work | Eleven. | Who: nobody. Back: next time. |", "- A11 (in work without Who, Back): Eleven."],
    [`| A12 | later | Twelve. | Reason: Later. Issue: ${url}. Back: soon. |`, "- A12 (later without Reason, Back): Twelve."],
  ];
  world.link([await world.write("list.md", table(...SETTLED, ...rows.map(([row]) => row)))]);
  assert.deepEqual(named(world.stop()), rows.map(([, line]) => line));
});

worldTest("the block asks for the repair first, and offers in work only for work that somebody else does already", async (world) => {
  world.link([await world.write("list.md", table("| W1 | open | The page is blank. | |"))]);
  const [fix, wait, defer, ...others] = world.stop().reason!.split("\n").filter((line) => /^\d\. /.test(line));
  assert.match(fix!, /You can fix it: fix it now, in this turn\. .*`fixed`.*`Proof:`/);
  assert.match(wait!, /does it already: .*`in work`.*`Who:` \(not you\).*`Back:`/);
  assert.match(defer!, /`later`.*`Reason:`.*`Issue:`.*`Back:`/);
  assert.deepEqual(others, []);
});

worldTest("a row in work that names only the agent counts as open, because the work of the agent ends at the stop", async (world) => {
  const list = (...names: string[]) =>
    world.write("list.md", table(...names.map((who, i) => `| E${i + 1} | in work | Text ${i + 1}. | Who: ${who}. Back: the tests end. |`)));
  const onlyYou = ["me", "Me (this session)", "**myself**", "I", "self", "me, next turn", "this agent", "me (the lead)", "me, the project manager, later"];
  world.link([await list(...onlyYou)]);
  assert.deepEqual(named(world.stop()), onlyYou.map((_, i) => `- E${i + 1} (in work, but Who names only you, and you stop now): Text ${i + 1}.`));

  await list(
    "me and the loader worker", "me, the loader worker and the map worker", "me (background run b12)", "the background build of this session",
    "I. Chan", "the lead designer", "the main agent", "another agent", "self-hosted build 12", "same work as W1", "陳", "I started the build b12",
  );
  assert.deepEqual(named(world.stop()), []);
});

worldTest("a row that the hook cannot read counts as open, and the block says why", async (world) => {
  world.link([await world.write("list.md", table(
    "| B1 | [>] | One. | Who: x. Back: y. |",
    "| B2 | fixed | The form `a|b` fails. | Proof: abc1234 |",
    "| B3 | fixed | The form `a\\|b` fails. | Proof: abc1234 |",
    "| B4 | fixed | Four. | Proof: abc1234 |",
    "| B4 | fixed | Four again. | Proof: abc1234 |",
    "| | open | No id. | |",
    "| B6 | fixed | | Proof: abc1234 |",
    "",
    "| B7 | open | A row after an empty line. | |",
  ))]);
  assert.deepEqual(named(world.stop()), [
    '- B1 (unknown state "[>]"): One.',
    "- B2 (5 cells, the table has 4; write \\| for a | in a cell): The form `a",
    "- B4 (2 rows have this id): Four.",
    "- B4 (2 rows have this id): Four again.",
    "- line 10 (no id): | | open | No id. | |",
    "- B6 (no text): ",
    "- B7 (open): A row after an empty line.",
  ]);
});

worldTest("a list can have more than one table, in either column order, but only tables of weak points", async (world) => {
  world.link([await world.write("list.md", [
    "\uFEFF| State | Id | What the player meets | Now |", "|---|---|---|---|", "| open | W1 | One. | |", "",
    "## Found later", "", "| Id | State | What the receiver meets | Details |", "|:--|:-:|---|--:|", "| W2 | open | Two. | |", "",
    "## Builds", "", "| Build | Result |", "|---|---|", "| 12 | open |", "",
    "| State | What |", "|---|---|", "| open | Three. |",
  ].join("\r\n"))]);
  assert.deepEqual(named(world.stop()), [
    "- W1 (open): One.",
    "- W2 (open): Two.",
    "- line 13 (this table has no Id and no State column; give it both, or move it to another file): | Build | Result |",
    "- line 17 (this table has no Id column; give it both, or move it to another file): | State | What |",
  ]);
});

worldTest("each row that Markdown shows counts, however the table is written", async (world) => {
  const head = "| Id | State | What the receiver meets | Details |\n|---|---|---|---|";
  world.link([await world.write("list.md", [
    head,
    "| C1 | fixed | One. | Proof: commit abc1234. |",
    "C2 | open | No first border. | |",
    "C3 | fixed | No first border, and complete. | Proof: commit abc1234.",
    "|---|---|---|---|",
    "| **C4** | `Open` | Below a line that separates two groups. | |",
    "| C5 | open | No last cell. |", "",
    "Id | State | What | Details", "---|---|---|---", "C6 | open | A table with no outer borders. |", "",
    "| **Id** | **State:** | What | Details |", "| :-- | :-: | --- | --: |", "| ~~C7~~ | ~~open~~ | A row that is struck out. | |", "",
    "```npm test``` is the check of the next table.", "", head, "| C8 | open | Between two lines that start with inline code. | |", "",
    "```npm run build``` is one more.", "", "<!-->", "",
    "> | Id | State | What | Details |", "> |---|---|---|---|", "> | C9 | open | In a quote. | |", "",
    "~~~", "```", "~~~", "", head, "| C10 | open | Below a code block that shows a code mark. | |", "", "```", "an example", "```", "",
    head.split("\n")[0], "| C11 | open | The line below the header is not there. | |", "",
    "<!-- the end of the comment -->",
  ].join("\n"))]);
  assert.deepEqual(named(world.stop()), [
    "- C2 (open): No first border.",
    "- C4 (open): Below a line that separates two groups.",
    "- C5 (open): No last cell.",
    "- C6 (open): A table with no outer borders.",
    "- C7 (open): A row that is struck out.",
    "- C8 (open): Between two lines that start with inline code.",
    "- C9 (open): In a quote.",
    "- C10 (open): Below a code block that shows a code mark.",
    "- C11 (open): The line below the header is not there.",
  ]);
});

worldTest("a line that looks like a row, but that the hook cannot read, counts as open, and the list cannot be closed", async (world) => {
  const good = table("| D1 | fixed | One. | Proof: commit abc1234. |").trimEnd(); // Lines 1 to 5.
  const write = (text: string) => world.write("list.md", `${text}\n\nClosed: 2026-12-31\n`);
  world.link([await write(good)]);
  assert.deepEqual(world.stop(), {}, "the list is closed");

  const noRow = (line: string) => `(this is no row of a table with the columns Id and State; write it as a row there, or as plain text, with \\| for |): ${line}`;
  const noColumn = (names: string, line: string) => `(this table has no ${names} column; give it both, or move it to another file): ${line}`;
  const noCells = (line: string) => `(Markdown shows text directly below a table as a row; write its cells, or put an empty line above it): ${line}`;
  const D2 = "| D2 | open | The page is blank. | |";
  const cases: Array<[text: string, ...lines: string[]]> = [
    // One line names another table, not each of its rows.
    [`${good}\n\n| No | Status | What |\n|---|---|---|\n| 2 | open | The page is blank. |\n| 3 | open | Three. |`, `- line 7 ${noColumn("Id and no State", "| No | Status | What |")}`],
    [`${good}\n\nNo | State | What\n---|---|---\n2 | open | The page is blank.`, `- line 7 ${noColumn("Id", "No | State | What")}`],
    [`${good}\n\n\`No | State | What\`\n|---|---|---|\nD2 open`, `- line 7 ${noColumn("Id", "`No | State | What`")}`],
    [`${good}\n| No | Status | What | |\n|---|---|---|---|\n| D1 | open | The page is blank. | |`,
      "- D1 (2 rows have this id): One.", '- line 6 (unknown state "status"): | No | Status | What | |', "- D1 (2 rows have this id): The page is blank."],
    [`${D2}\n${good}`, `- line 1 ${noRow(D2)}`],
    [`${good}\n\n| Build | Result |\n|---|---|\n| 12 | open |\n\n${D2}`, `- line 7 ${noColumn("Id and no State", "| Build | Result |")}`, `- line 11 ${noRow(D2)}`],
    [`${good}\nD2 open the page is blank`, `- line 6 ${noCells("D2 open the page is blank")}`],
    [`> ${good.split("\n").slice(2).join("\n> ")}\n> D2 open the page is blank`, `- line 4 ${noCells("> D2 open the page is blank")}`],
    [`${good}\n<b>D2</b> open`, `- line 6 ${noCells("<b>D2</b> open")}`],
    [`${good}\n<https://github.com/o/r/issues/12> is open`, `- line 6 ${noCells("<https://github.com/o/r/issues/12> is open")}`],
    [`${good}\n\n<table>\n<tr><td>D2</td><td>open</td></tr>\n</table>`, `- line 8 ${noRow("<tr><td>D2</td><td>open</td></tr>")}`],
    [`${good}\n- [ ] The page is blank.`, `- line 6 ${noRow("- [ ] The page is blank.")}`],
    [`${good}\n\n1. [x] D2 | open | The page is blank.`, `- line 7 ${noRow("1. [x] D2 | open | The page is blank.")}`],
    [`${good}\n| **Release gate** | | | |`, '- line 6 (unknown state ""): | **Release gate** | | | |'],
    [`${good}\n| **Release gate** | | | |\n|---|---|---|---|\n| D1 | open | Below a group. | |`,
      "- D1 (2 rows have this id): One.", '- line 6 (unknown state ""): | **Release gate** | | | |', "- D1 (2 rows have this id): Below a group."],
    [`${good}\nEach row above | is done`, '- line 6 (unknown state "is done"): Each row above | is done'],
    [`${good}\n\n| No | Status | What |\n| 2 | open | The page is blank. |`, `- line 7 ${noRow("| No | Status | What |")}`, "- 2 (open): The page is blank."],
  ];
  // Such a line is no weak point with an id. So the next text, without that line, has no deleted row.
  for (const [text, ...lines] of cases) {
    await write(text);
    assert.deepEqual(named(world.stop()), lines);
  }
});

worldTest("a row in a list, or after an empty line, counts as each other row", async (world) => {
  const good = table("| D1 | fixed | One. | Proof: commit abc1234. |");
  world.link([await world.write("list.md", `${good}- | D2 | open | In a list. | |\n- D3 | open | In a list, no first border.\n\nD4 | open | After an empty line. | |\n1. | D5 | later | Five. | |\n`)]);
  assert.deepEqual(named(world.stop()), [
    "- D2 (open): In a list.", "- D3 (open): In a list, no first border.", "- D4 (open): After an empty line.", "- D5 (later without Reason, Issue, Back): Five.",
  ]);
});

worldTest("other text in the list is no weak point", async (world) => {
  const good = (id: string) => table(`| ${id} | fixed | One. | Proof: commit abc1234. |`).trimEnd();
  world.link([await world.write("list.md", [
    "# Weak points | the shop", "States: `open`, `in work`. The command `a | b` and the text a \\| b are only text.", "",
    good("D1"), "## Notes", "D1 waited for the `<tr>` of the page.", "",
    "<details>", "", good("D2"), "</details>", "", good("D6"), "<!-- a comment -->", "", good("D3"), "- A note.", "- [A link](x.md)", "",
    good("D4"), "> The next work has its own list.", "", good("D5"), "---", "Closed: 2026-12-31",
  ].join("\n"))]);
  assert.deepEqual(world.stop(), {});
});

const [W1, W2, W3, W4] = SETTLED as [string, string, string, string];

worldTest("a deleted row counts as open until it is back", async (world) => {
  const list = await world.write("list.md", table(W1, W2));
  world.link([list]);
  await world.write("list.md", table(W1));
  assert.deepEqual(named(world.stop()), ["- W2 (deleted; put the row back): The export has no header."], "the row was there at the link");

  await world.write("list.md", table(W1, W2, W3));
  assert.equal(world.stop().decision, undefined);
  await world.write("list.md", table(W1, W2));
  assert.deepEqual(named(world.stop()), ["- W3 (deleted; put the row back): The page closes when you go back."], "the row was there at a stop");
});

function git(cwd: string, ...args: string[]) {
  const run = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...args], {
    // A fast agent makes many commits in one second, so the date does not give their order.
    cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z", GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z" },
  });
  assert.equal(run.status, 0, `git ${args.join(" ")}: ${run.stderr}`);
}

/** A new Git project in the temp folder. `commit` writes one file and commits it. */
async function project(world: World) {
  const repo = path.join(world.root, "repo");
  await fs.mkdir(repo);
  git(repo, "init", "-qb", "main");
  const commit = async (name: string, text: string) => {
    await world.write(`repo/${name}`, text);
    git(repo, "add", name);
    git(repo, "commit", "-qm", "list");
  };
  return { repo, commit };
}

const EXAMPLE = ["```md", "| Id | State | What the receiver meets | Details |", "|---|---|---|---|", "| W0 | open | An example. | |", "```", ""];

worldTest("a row in a comment or a code block is no row, so a weak point cannot hide there", async (world) => {
  const list = await world.write("list.md", table(W1, W2));
  world.link([list]);
  await world.write("list.md", [table(W1), "<!--", table(W2), "-->", "", ...EXAMPLE, "| Id | State | The `<!--` in a cell | Details |", "|---|---|---|---|", OPEN].join("\n"));
  assert.deepEqual(named(world.stop()), [OPEN_LINE, "- W2 (deleted; put the row back): The export has no header."]);
});

worldTest("a new session knows a row that a commit, a move or a merge removed before it linked the list", async (world) => {
  const { repo, commit } = await project(world);
  // Another column order and an example in an old version must not give false rows.
  await commit("old name.md", ["| State | Id | What | Now |", "|---|---|---|---|", "| in work | W1 | Old text. | Who: x. Back: y. |", "", ...EXAMPLE].join("\n"));
  await commit("old name.md", table(W1, W2, fixed("W5")));
  git(repo, "mv", "old name.md", "list.md");
  await commit("list.md", table(W1, W2)); // The move loses W5.
  git(repo, "checkout", "-qb", "other");
  await commit("list.md", table(W1, W2, W3));
  git(repo, "checkout", "-q", "main");
  git(repo, "merge", "-qs", "ours", "--no-commit", "other");
  await commit("list.md", table(W1, W2, W4)); // The merge loses W3, and only the merge has W4.
  await commit("list.md", table(W1));

  assert.equal(world.link(["list.md"], { cwd: repo, session: "new" }).status, 0);
  assert.deepEqual(named(world.stop({ session_id: "new" })), [
    "- W2 (deleted; put the row back): The export has no header.",
    "- W5 (deleted; put the row back): Text of W5.",
    "- W3 (deleted; put the row back): The page closes when you go back.",
    "- W4 (deleted; put the row back): 地圖是空白的。",
  ]);
});

worldTest("a new list does not get the rows of an old list that it looks like", async (world) => {
  const { repo, commit } = await project(world);
  await commit("old.md", table(fixed("W1"), fixed("W2"), fixed("W3")));
  await commit("list.md", table(fixed("W1"), fixed("W2"))); // For Git, this is a copy of old.md.
  await commit("list.md", table(fixed("W1")));

  assert.equal(world.link(["list.md"], { cwd: repo }).status, 0);
  assert.deepEqual(named(world.stop()), ["- W2 (deleted; put the row back): Text of W2."]);
});

const OPEN = "| W9 | open | The start button does nothing on a phone. | |";
const OPEN_LINE = "- W9 (open): The start button does nothing on a phone.";

worldTest("the list holds for its session: after a move to another repo and after a compaction, and not for another session", async (world) => {
  await world.write("repo-a/docs/list.md", table(OPEN));
  const other = path.dirname(await world.write("repo-b/.worktrees/x/README.md", "another repo"));
  world.link(["docs/list.md"], { cwd: path.join(world.root, "repo-a") });

  assert.deepEqual(named(world.stop({}, { cwd: other })), [OPEN_LINE], "the agent moved to another repo");
  // A compaction keeps the session id. The text about the list can be gone from the conversation.
  const transcript = await world.write("transcript.jsonl", JSON.stringify({ type: "user", isCompactSummary: true, message: { role: "user", content: "Summary: we fixed a button." } }));
  assert.deepEqual(named(world.stop({ transcript_path: transcript })), [OPEN_LINE], "after a compaction");
  assert.deepEqual(world.stop({ session_id: "s2" }, { cwd: path.join(world.root, "repo-a", "docs") }), {}, "another session in the same folder");
});

/** For each host: the variable in the shell of the agent, and the Stop payload of the same session. */
const HOSTS: Array<{ host: string; env: NodeJS.ProcessEnv; payload: Record<string, unknown>; blocked: (reason: string) => Output; continued: Record<string, unknown>; aborted?: Record<string, unknown>; edit: unknown }> = [
  {
    host: "Claude Code", env: { CLAUDE_CODE_SESSION_ID: "id-1" }, payload: { session_id: "id-1" }, blocked: (reason) => ({ decision: "block", reason }), continued: { stop_hook_active: true },
    edit: { type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", name: "Edit", input: { file_path: "a.ts" } }] } },
  },
  {
    host: "Codex", env: { CODEX_SESSION_ID: "id-1", CODEX_THREAD_ID: "sub-thread" }, payload: { session_id: "id-1", turn_id: "t" }, blocked: (reason) => ({ decision: "block", reason }), continued: { stop_hook_active: true },
    edit: { type: "response_item", payload: { type: "custom_tool_call", name: "apply_patch", input: "*** Begin Patch\n*** Update File: a.ts\n" } },
  },
  {
    // Cursor gives its shell the encoded id, with "_" for "%".
    host: "Cursor", env: { CURSOR_CONVERSATION_ID: "id_2F1" },
    payload: { session_id: undefined, hook_event_name: "stop", conversation_id: "id/1", workspace_roots: [os.tmpdir()], status: "completed", loop_count: 0 },
    blocked: (reason) => ({ followup_message: reason }), continued: { loop_count: 1 }, aborted: { status: "aborted" },
    edit: { role: "assistant", message: { content: [{ type: "tool_use", name: "StrReplace", input: { path: "a.ts" } }] } },
  },
  {
    host: "Antigravity", env: { ANTIGRAVITY_CONVERSATION_ID: "id-1" },
    payload: { session_id: undefined, hook_event_name: undefined, hookEventName: "Stop", conversationId: "id-1", continuationActive: false, terminationReason: "NO_TOOL_CALL" },
    blocked: (reason) => ({ decision: "continue", reason }), continued: { continuationActive: true }, aborted: { terminationReason: "USER_CANCELED" },
    edit: { source: "MODEL", type: "PLANNER_RESPONSE", tool_calls: [{ name: "write_to_file", args: { TargetFile: "a.ts" } }] },
  },
];
for (const { host, env, payload, blocked, continued, aborted } of HOSTS) {
  worldTest(`${host}: the link command finds the session, and the block has the shape of the host`, async (world) => {
    const link = world.link([await world.write("list.md", table(OPEN))], { env: { CLAUDE_CODE_SESSION_ID: undefined, ...env } });
    assert.equal(link.status, 0, link.stderr);
    if (aborted) {
      // The user stopped the agent: the hook must not start it again, and this stop is not the one block of the turn.
      assert.deepEqual(world.stop({ ...payload, ...aborted }), {}, "aborted");
      assert.match(world.stderr, /1 open or not complete \(W9\)/);
    }
    const output = world.stop(payload);
    assert.deepEqual(named(output), [OPEN_LINE]);
    assert.deepEqual(output, blocked((output.reason ?? output.followup_message)!));

    // The agent changed nothing and stops again: it is free, and the open row is not silent.
    const second = world.stop({ ...payload, ...continued });
    assert.deepEqual([second.decision, second.reason, second.followup_message], [undefined, undefined, undefined]);
    assert.match(world.stderr, /1 open or not complete \(W9\)/);
    // Cursor and Antigravity have no field that shows a message to the user.
    assert.equal(second.systemMessage?.trim(), aborted ? undefined : world.stderr.trim());
  });
}

worldTest("an agent that runs inside another agent links the list for both sessions", async (world) => {
  world.link([await world.write("list.md", table(OPEN))], { session: "outer", env: { CODEX_SESSION_ID: "inner" } });
  assert.deepEqual(named(world.stop({ session_id: "outer" })), [OPEN_LINE]);
  assert.deepEqual(named(world.stop({ session_id: "inner" })), [OPEN_LINE]);
});

worldTest("the link command says why it makes no link", async (world) => {
  const list = await world.write("list.md", table(OPEN));
  const cases: Array<[string, string[], NodeJS.ProcessEnv, RegExp]> = [
    ["no session", [list], { CLAUDE_CODE_SESSION_ID: undefined }, /no session id.*CLAUDE_CODE_SESSION_ID.*CODEX_SESSION_ID.*CURSOR_CONVERSATION_ID/s],
    ["no argument", [], {}, /usage: .*weak-points\.mjs <list\.md>/i],
    ["an unknown option", [list, "--close"], {}, /--close/],
    ["an empty old path", [list, "--was", ""], {}, /"" is not a linked list of this session/],
    ["no such file", ["gone.md"], {}, /gone\.md.*ENOENT|ENOENT.*gone\.md/s],
    ["a folder", ["."], {}, /EISDIR/],
    ["no table", [await world.write("notes.md", "# Notes\n\n| Build | Result |\n|---|---|\n| 12 | ok |\n")], {}, /notes\.md.*no table with the columns Id and State/s],
  ];
  for (const [name, args, env, message] of cases) {
    const run = world.link(args, { env });
    assert.notEqual(run.status, 0, name);
    assert.match(run.stderr, message, name);
    assert.doesNotMatch(run.stderr, /\n\s+at /, `${name}: a message, not a stack`);
  }
  assert.deepEqual(world.stop(), {}, "none of them made a link");
});

const CONTINUED = { stop_hook_active: true };
const row = (id: string, state: string, details = "") => `| ${id} | ${state} | Text of ${id}. | ${details} |`;
const fixed = (id: string) => row(id, "fixed", "Proof: commit abc1234.");

worldTest("each turn starts with a block; a continued stop blocks again only when the open rows are not the ones it named before", async (world) => {
  const write = (...rows: string[]) => world.write("list.md", table(...rows));
  const ids = (output: Output) => named(output).map((line) => line.split(" ")[1]);
  world.link([await write(row("W1", "open"), row("W2", "open"))]);
  assert.deepEqual(ids(world.stop()), ["W1", "W2"]);

  await write(fixed("W1"), row("W2", "open"));
  assert.deepEqual(ids(world.stop(CONTINUED)), ["W2"], "one row is fixed: the rest is named again");
  assert.deepEqual(ids(world.stop(CONTINUED)), [], "nothing changed");

  await write(fixed("W1"), row("W2", "later"), row("W3", "open"));
  assert.deepEqual(ids(world.stop(CONTINUED)), ["W2", "W3"], "a new row, and a row with a new fault");
  await write(fixed("W1"), row("W2", "later", "Reason: lower priority."), row("W3", "open"));
  assert.deepEqual(named(world.stop(CONTINUED)), ["- W2 (later without Issue, Back): Text of W2.", "- W3 (open): Text of W3."]);

  assert.deepEqual(ids(world.stop()), ["W2", "W3"], "a new turn starts with a block");
  assert.deepEqual(ids(world.stop(CONTINUED)), []);
});

worldTest("a chain of stops ends, also when rows go open and fixed again and again", async (world) => {
  const states: Array<[string, string]> = [["open", "open"], ["fixed", "open"], ["open", "fixed"], ["fixed", "open"], ["open", "open"], ["open", "fixed"], ["fixed", "open"]];
  const write = ([one, two]: [string, string]) => world.write("list.md", table(...[["W1", one], ["W2", two]].map(([id, state]) => (state === "open" ? row(id!, "open") : fixed(id!)))));
  world.link([await write(states[0]!)]);
  const blocks: boolean[] = [];
  for (const [i, state] of states.entries()) {
    await write(state);
    blocks.push(world.stop(i ? CONTINUED : {}).decision === "block");
  }
  assert.deepEqual(blocks, [true, true, true, false, false, false, false]);
});

worldTest("a list that the hook cannot read blocks once in each turn, with the cause, and its rows are not forgotten", async (world) => {
  const list = await world.write("list.md", table(W1, W2));
  world.link([list]);
  world.link([await world.write("other.md", table(OPEN))]);
  const breaks: Array<[string, () => Promise<unknown>, RegExp]> = [
    ["gone", () => fs.rm(list), /ENOENT/],
    ["a folder", () => fs.mkdir(list), /EISDIR/],
    ["no table", () => fs.rmdir(list).then(() => world.write("list.md", "# Weak points\n")), /no table with the columns Id and State/],
  ];
  for (const [name, breakIt, cause] of breaks) {
    await breakIt();
    const first = world.stop();
    assert.equal(first.decision, "block", name);
    assert.match(first.reason!, /Cannot read the weak-point list \S*[\\/]list\.md: /, name);
    assert.match(first.reason!, cause, name);
    assert.deepEqual(named(first), [OPEN_LINE], `${name}: the other list is checked too`);
    const second = world.stop(CONTINUED);
    assert.equal(second.decision, undefined, name);
    assert.match(second.systemMessage!, cause, name);
  }
  await world.write("list.md", table(W1));
  assert.deepEqual(named(world.stop()).sort(), ["- W2 (deleted; put the row back): The export has no header.", OPEN_LINE]);
});

worldTest("a record that the hook cannot read or save blocks once in each turn, with its path and the cause", async (world) => {
  const list = await world.write("list.md", table(W1));
  world.link([list]);
  // A test uses the place of the record only to break it.
  const dir = path.join(world.root, "home", ".ycm-harness", "weak-points", "s1");
  const file = path.join(dir, (await fs.readdir(dir))[0]!);
  const good = await fs.readFile(file, "utf8");
  const breaks: Array<[string, () => Promise<unknown>, () => Promise<unknown>, string, RegExp]> = [
    ["half a file", () => fs.writeFile(file, good.slice(0, 20)), () => fs.writeFile(file, good), file, /Cannot read .*JSON/],
    ["another file", () => fs.writeFile(file, "{}"), () => fs.writeFile(file, good), file, /Cannot read .*not a link/],
    // The hook writes a temp file first, so a folder with that name makes each save fail.
    ["no save", () => fs.mkdir(`${file}.tmp`), () => fs.rmdir(`${file}.tmp`), file, /Cannot save .*EISDIR/],
    ["no folder", async () => { await fs.rename(dir, `${dir}-away`); await fs.writeFile(dir, ""); }, async () => { await fs.rm(dir); await fs.rename(`${dir}-away`, dir); }, dir, /Cannot read .*ENOTDIR/],
  ];
  for (const [name, breakIt, repair, place, cause] of breaks) {
    await breakIt();
    const first = world.stop();
    assert.equal(first.decision, "block", name);
    assert.ok(first.reason!.includes(place), `${name}: ${first.reason}`);
    assert.match(first.reason!, cause, name);
    // The hook cannot know what it told this turn, so it must not block again.
    const second = world.stop(CONTINUED);
    assert.equal(second.decision, undefined, name);
    assert.match(second.systemMessage!, cause, name);
    await repair();
    assert.equal(world.stop().decision, undefined, `${name}: repaired`);
  }

  await fs.mkdir(`${file}.tmp`);
  await world.write("list.md", table(OPEN));
  const both = world.stop();
  assert.match(both.reason!, /Cannot save .*EISDIR/);
  assert.deepEqual(named(both), ["- W1 (deleted; put the row back): The map is blank for 5 s.", OPEN_LINE].reverse());
  assert.equal(world.stop(CONTINUED).decision, undefined, "no endless loop when nothing can be saved");
});

worldTest("a list that moved keeps its rows and gives up its old place", async (world) => {
  const old = await world.write("old/list.md", table(W1, W2, OPEN));
  world.link([old]);
  await fs.rm(old);
  // The agent copies the command from the message. The table lost W2 in the move.
  const was = /--was "([^"]+)"/.exec(world.stop().reason!)![1]!;
  const moved = await world.write("new/list.md", table(W1, OPEN));

  const wrong = world.link(["new/lost.md", "--was", was]);
  assert.notEqual(wrong.status, 0);
  assert.match(world.stop().reason!, /Cannot read the weak-point list .*old/, "a command that fails removes nothing");
  const unknown = world.link([moved, "--was", path.join(world.root, "x.md")]);
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /x\.md" is not a linked list of this session/);

  for (const from of [was, moved]) {
    const run = world.link([moved, "--was", from]);
    assert.equal(run.status, 0, run.stderr);
    const output = world.stop();
    assert.deepEqual(named(output), [OPEN_LINE, "- W2 (deleted; put the row back): The export has no header."]);
    assert.doesNotMatch(output.reason!, /Cannot read/);
  }
});

worldTest("a new row in the copy of another worktree is not silent, and a link to that copy moves the list there", async (world) => {
  const { repo, commit } = await project(world);
  await commit("docs/list.md", table(row("W1", "open"), W2));
  git(repo, "worktree", "add", "-q", "-b", "other", path.join(world.root, "wt"));
  const [linked, other] = [await fs.realpath(path.join(world.root, "wt/docs/list.md")), await fs.realpath(path.join(repo, "docs/list.md"))];
  await fs.writeFile(linked, table(fixed("W1"), W2));
  assert.match(world.link([linked]).stdout, /reads this copy of the list at each stop of this session\. Edit only this copy: the state of a row in the copy of another worktree does not count\./);
  assert.match(world.stop({}, { cwd: repo }).systemMessage!, /1 later, 1 fixed/, "the old state in the other copy does not count");

  await commit("docs/list.md", table(row("W1", "open"), W2, OPEN));
  const { reason } = world.stop({}, { cwd: repo });
  assert.deepEqual(named({ reason }), [`- W9 (only in ${other}): The start button does nothing on a phone.`]);
  const advice = /link the other copy: node ".*weak-points\.mjs" <its path>$/m;
  assert.match(reason!, advice);

  const moved = world.link([other]).stdout;
  assert.ok(moved.includes(`The link of ${linked} moved to this copy.`), moved);
  await fs.rm(linked);
  const next = world.stop();
  assert.deepEqual(named(next), ["- W1 (open): Text of W1.", OPEN_LINE], "one list, and it is the new copy");
  assert.doesNotMatch(next.reason!, advice);

  // The agent gives the old path too, and it has the same open rows: this turn was told them.
  await fs.copyFile(other, linked);
  const back = world.link([linked, "--was", other]);
  assert.deepEqual([back.status, back.stderr], [0, ""]);
  assert.equal(world.stop(CONTINUED).decision, undefined);
  assert.equal(named(world.stop()).length, 2);
});

worldTest("a link to a copy that lost each row of the list moves the list there too, and asks for the lost rows", async (world) => {
  const { repo, commit } = await project(world);
  await commit("list.md", table(row("W1", "open")));
  git(repo, "worktree", "add", "-q", "-b", "other", path.join(world.root, "wt"));
  const first = await fs.realpath(path.join(repo, "list.md"));
  world.link([first]);
  const { stdout } = world.link([await world.write("wt/list.md", table(OPEN))]);
  assert.ok(stdout.includes(`The link of ${first} moved to this copy.`), stdout);
  assert.deepEqual(named(world.stop()), [OPEN_LINE, `- W1 (only in ${first}): Text of W1.`]);
});

worldTest("the hook finds the copy in the main worktree of a submodule, whose Git folder is in another project", async (world) => {
  const { repo, commit } = await project(world);
  await commit("list.md", table(W2));
  const outer = path.join(world.root, "outer");
  git(world.root, "init", "-qb", "main", "outer");
  git(outer, "-c", "protocol.file.allow=always", "submodule", "--quiet", "add", repo, "a sub");
  const main = await fs.realpath(path.join(outer, "a sub", "list.md"));
  git(path.dirname(main), "worktree", "add", "-q", "-b", "other", path.join(world.root, "wt"));
  world.link([path.join(world.root, "wt", "list.md")]);
  await fs.writeFile(main, table(W2, OPEN));
  assert.deepEqual(named(world.stop()), [`- W9 (only in ${main}): The start button does nothing on a phone.`]);
  world.link([main]);
  await fs.writeFile(path.join(world.root, "wt", "list.md"), table(W2, row("W10", "open")));
  assert.deepEqual(named(world.stop()).map((line) => line.split(" (")[0]), ["- W9", "- W10"], "and from the main worktree, the copy in the other one");
});

worldTest("the list of other work with the same path in another worktree is not a copy", async (world) => {
  const { repo, commit } = await project(world);
  await commit("README.md", "x");
  git(repo, "worktree", "add", "-q", "-b", "other", path.join(world.root, "wt"));
  const mine = await world.write("wt/list.md", table(W1));
  world.link([await world.write("repo/list.md", table(row("W1", "open"), OPEN))], { session: "s2" });
  assert.doesNotMatch(world.link([mine]).stdout, /moved to this copy/);
  assert.equal(world.stop().decision, undefined, "an open row of another session");
  // One session can have both. Then they have two links.
  world.link([path.join(repo, "list.md")]);
  assert.deepEqual(named(world.stop()), ["- W1 (open): Text of W1.", OPEN_LINE]);
  assert.match(world.stop(CONTINUED).systemMessage!, /1 in work.*wt.*2 open or not complete|2 open or not complete.*\n.*1 in work/s);
});

worldTest("a list cannot be closed while another copy has one more row, and a closed list stays silent when a copy goes on", async (world) => {
  const { repo, commit } = await project(world);
  await commit("list.md", table(W2));
  git(repo, "worktree", "add", "-q", "-b", "other", path.join(world.root, "wt"));
  const other = await fs.realpath(path.join(world.root, "wt", "list.md"));
  const list = path.join(repo, "list.md");
  world.link([list]);
  await fs.writeFile(other, table(W2, W3));
  await fs.writeFile(list, `${table(W2)}\nClosed: 2026-12-31\n`);
  assert.deepEqual(named(world.stop()), [`- W3 (only in ${other}): The page closes when you go back.`]);
  await fs.writeFile(list, `${table(W2, W3)}\nClosed: 2026-12-31\n`);
  assert.deepEqual(world.stop(), {});
  await fs.writeFile(other, table(W2, W3, OPEN));
  assert.deepEqual(world.stop(), {}, "the next work, in another worktree");
  await fs.writeFile(list, table(W2, W3));
  world.stop();
  assert.deepEqual(named(world.stop()), [`- W9 (only in ${other}): The start button does nothing on a phone.`], "the list is open again");
});

worldTest("a Git record that the hook cannot read does not hide the rows of the list, and the block has the cause", async (world) => {
  const { repo, commit } = await project(world);
  await commit("list.md", table(OPEN));
  git(repo, "worktree", "add", "-q", "-b", "other", path.join(world.root, "wt"));
  world.link([path.join(repo, "list.md")]);
  const record = path.join(repo, ".git", "worktrees", "wt", "gitdir");
  await fs.rename(record, `${record}.away`);
  const lines = named(world.stop());
  assert.equal(lines[0], OPEN_LINE);
  assert.match(lines[1]!, /^- other worktrees \(cannot look there for copies of this list\): ENOENT.*gitdir/);
  assert.equal(lines.length, 2);
  assert.equal(world.stop(CONTINUED).decision, undefined);

  // The link command makes the link too, and says what it could not do: the link of the first copy stays.
  const copy = path.join(world.root, "wt", "list.md");
  const run = world.link([copy]);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^Cannot look for a copy of this list in the other worktrees: ENOENT.*gitdir.* that link stays\./m);
  assert.deepEqual(named(world.stop()), [...lines, ...lines]);
  await fs.rename(`${record}.away`, record);
  assert.match(world.link([copy]).stdout, /^The link of .*list\.md moved to this copy\.$/m);
  assert.deepEqual(named(world.stop()), [OPEN_LINE]);

  // A worktree that is gone, but not yet pruned, is no failure.
  world.link([path.join(repo, "list.md")]);
  await fs.rm(path.join(world.root, "wt"), { recursive: true });
  assert.deepEqual(named(world.stop()), [OPEN_LINE]);
});

worldTest("the link command can run again: it forgets no row and what this turn was told", async (world) => {
  const list = await world.write("list.md", table(W1, W2));
  world.link([list]);
  await world.write("list.md", table(W1, OPEN));
  const lines = [OPEN_LINE, "- W2 (deleted; put the row back): The export has no header."];
  assert.deepEqual(named(world.stop()), lines);
  world.link([list]);
  assert.equal(world.stop(CONTINUED).decision, undefined, "the same rows in the same turn");
  assert.deepEqual(named(world.stop()), lines);
});

worldTest("a closed list is silent, and a list cannot be closed while a row is open, in work, not complete or deleted", async (world) => {
  const write = (closed: string, ...rows: string[]) => world.write("list.md", `${table(...rows)}\n${closed}\n`);
  const list = await write("Closed:", W1, W2, OPEN);
  world.link([list]);
  assert.deepEqual(named(world.stop()), [OPEN_LINE], "an empty close line is the form, not a close");

  const later = "| W2 | later | The export has no header. | Reason: lower priority. |";
  await write("Closed: 2026-12-31", W1, later, W3, OPEN);
  assert.deepEqual(named(world.stop()), [
    "- W1 (in work, but the list is closed): The map is blank for 5 s.",
    "- W2 (later without Issue, Back): The export has no header.",
    OPEN_LINE,
  ]);
  assert.match(world.stop(CONTINUED).systemMessage!, /3 open or not complete \(W1, W2, W9\), 1 fixed\. The list has a close line that is not valid/);

  const done = "| W1 | fixed | The map is blank for 5 s. | Proof: commit abc1234. |";
  await write("Closed: 2026-12-31", done, W2);
  assert.deepEqual(named(world.stop()), [
    "- W3 (deleted; put the row back): The page closes when you go back.",
    "- W9 (deleted; put the row back): The start button does nothing on a phone.",
  ]);
  const doneToo = "| W9 | fixed | The start button does nothing on a phone. | Proof: commit abc1234. |";
  const all = [done, W2, W3, doneToo] as const;
  await write("Closed: yes", ...all);
  assert.deepEqual(named(world.stop()), ["- line 10 (a close needs a date, YYYY-MM-DD): Closed: yes"]);
  await write("", ...all);
  assert.match(world.stop().systemMessage!, /^Weak points: 1 later, 3 fixed\. The list is not closed: .*list\.md$/);

  await write("**Closed:** 2026-12-31", ...all);
  assert.deepEqual(world.stop(), {});
  assert.equal(world.stderr, "");
  await fs.rename(list, `${list}.away`);
  assert.deepEqual(world.stop(), {}, "the worktree of a closed list is gone");
  await write("Closed: 2026-12-31", done, W2, W3, OPEN);
  assert.deepEqual(named(world.stop()), [OPEN_LINE], "the work starts again");
  await fs.rm(list);
  assert.match(world.stop().reason!, /Cannot read the weak-point list/, "the list was not closed when it went away");
});

worldTest("the weak points come in one block with the high-assurance block, the time-out and the notes check", async (world) => {
  const cli = (code: string) => world.write("quiet-cli.mjs", code);
  const answers = (output: unknown) => cli(`process.stdout.write(${JSON.stringify(JSON.stringify(output))});`);
  const transcript = await world.write("transcript.jsonl", JSON.stringify({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", name: "Edit", input: {} }] } }));
  const turn = { transcript_path: transcript };
  const cursor = { ...turn, hook_event_name: "stop", conversation_id: "s1", loop_count: 0 };
  const list = await world.write("list.md", table(OPEN));
  world.link([list]);

  const notes = world.stop(turn);
  assert.deepEqual(named(notes), [OPEN_LINE]);
  assert.match(notes.reason!, /\n\nNotes check: /);

  await answers({ decision: "block", reason: "Ticket T1 is not verified.", systemMessage: "T1" });
  const { reason, ...rest } = world.stop(turn);
  assert.deepEqual(rest, { decision: "block", systemMessage: "T1" });
  assert.match(reason!, /^Ticket T1 is not verified\.\n\nWeak-point check: 1 row is open/);
  assert.doesNotMatch(reason!, /Notes check/, "the high-assurance block wins over the notes check, as before");
  assert.match(world.stop(cursor).followup_message!, /^Ticket T1 is not verified\.\n\nWeak-point check: 1 row is open/);
  assert.deepEqual(Object.keys(world.stop({ ...turn, ...CONTINUED })), ["systemMessage"], "a continued stop does not pass on the block of the CLI");

  await answers({ systemMessage: "The tracker is gone." });
  const warned = world.stop();
  assert.deepEqual([warned.decision, warned.systemMessage], ["block", "The tracker is gone."]);
  assert.match(world.stop(CONTINUED).systemMessage!, /^The tracker is gone\.\s+Weak points: 1 open or not complete/);

  await cli("setTimeout(() => {}, 30_000);");
  const env = { YCM_HARNESS_STOP_TIMEOUT_MS: "300" };
  const late = world.stop(turn, { env });
  assert.match(late.reason!, /^ycm-harness: the Stop check did not finish in 0\.3 s.*\n\nWeak-point check: 1 row is open/);
  assert.match(world.stop({ ...turn, ...CONTINUED }, { env }).systemMessage!, /did not finish in 0\.3 s.*\s+Weak points: 1 open or not complete/);
  await world.write("list.md", table(OPEN, W1.replace("W1", "W5").replace("in work", "open")));
  const news = world.stop(CONTINUED, { env });
  assert.equal(named(news).length, 2, "the time-out does not hide a new open row");
  assert.match(news.systemMessage!, /did not finish in 0\.3 s/);
});

/** Lines of a Claude Code transcript: a message of the user or of the model, and a tool call of the model. */
const said = (role: "user" | "assistant", content: unknown, extra = {}) => `${JSON.stringify({ type: role, message: { role, content }, ...extra })}\n`;
const call = (name: string, input: Record<string, unknown> = {}) => said("assistant", [{ type: "tool_use", name, input }]);
const EDIT = call("Edit", { file_path: "a.ts" });

/** The answers of the harness CLI. The real one also never blocks a stop with `stop_hook_active`. */
const HIGH = `let input = ""; process.stdin.on("data", (text) => { input += text; }).on("end", () => {
  process.stdout.write(JSON.parse(input).stop_hook_active ? "{}" : JSON.stringify({ decision: "block", reason: "Ticket T1 is not verified." }));
});`;
const QUIET = 'process.stdout.write("{}");';

/** The checks in a block, in their order. */
const checksIn = (output: Output) => (output.reason ?? output.followup_message ?? "").split("\n\n")
  .flatMap((text) => (/^(Ticket T1|Weak-point check|Notes check|ycm-harness: the Stop check did not finish|The skill plan-and-advance started)/.exec(text)?.[1] ?? []));

/** A session of Claude Code with one linked list. `stop` and `again` (a continued stop) give the checks that block. */
async function session(world: World, ...rows: string[]) {
  const transcript = await world.write("transcript.jsonl", said("user", "Is the button ready?"));
  const write = (...lines: string[]) => world.write("list.md", table(...lines));
  world.link([await write(...rows)]);
  const stop = (extra: Record<string, unknown> = {}, options = {}) => checksIn(world.stop({ transcript_path: transcript, ...extra }, options));
  return { transcript, write, stop, again: (options = {}) => stop(CONTINUED, options), work: (...lines: string[]) => fs.appendFile(transcript, lines.join("")) };
}

worldTest("the work that a weak-point block asks for gets the high-assurance block, as the work of a new turn", async (world) => {
  const { write, stop, again, work } = await session(world, OPEN);
  assert.deepEqual(stop(), ["Weak-point check"], "a turn with no edit");
  await write(fixed("W9"));
  await work(said("user", "Stop hook feedback: ...", { isMeta: true }), EDIT);
  await world.write("quiet-cli.mjs", HIGH);
  assert.deepEqual(again(), ["Ticket T1"], "the repair in the same turn");
  await work(EDIT);
  assert.deepEqual(again(), [], "no endless loop: that block was not from the weak-point check");
});

worldTest("the work that a weak-point block asks for gets the notes check, and the record of the notes ends the turn", async (world) => {
  const { write, stop, again, work } = await session(world, OPEN);
  assert.deepEqual(stop(), ["Weak-point check"]);
  await write(fixed("W9"), row("W10", "open"));
  await work(EDIT);
  assert.deepEqual(again(), ["Weak-point check", "Notes check"], "each block has the checks of the work before it");
  await write(fixed("W9"), fixed("W10"));
  await work(EDIT);
  assert.deepEqual(again(), ["Notes check"]);
  await work(call("Bash", { command: "gh issue create --title x" }));
  assert.deepEqual(again(), []);
});

for (const { host, env, payload, continued, aborted, edit } of HOSTS) {
  worldTest(`${host}: the work after a weak-point block gets the other checks`, async (world) => {
    world.link([await world.write("list.md", table(OPEN))], { env: { CLAUDE_CODE_SESSION_ID: undefined, ...env } });
    const transcript = await world.write("transcript.jsonl", "");
    const stop = (extra: Record<string, unknown> = {}) => checksIn(world.stop({ ...payload, [host === "Antigravity" ? "transcriptPath" : "transcript_path"]: transcript, ...extra }));
    const work = () => fs.appendFile(transcript, `${JSON.stringify(edit)}\n`);
    assert.deepEqual(stop(), ["Weak-point check"]);
    await work();
    assert.deepEqual(stop(continued), ["Notes check"]);
    await work();
    assert.deepEqual(stop(continued), []);

    await world.write("quiet-cli.mjs", HIGH);
    assert.deepEqual(stop(), ["Ticket T1", "Weak-point check"]);
    await work();
    assert.deepEqual(stop(continued), ["Ticket T1"]);
    if (!aborted) return;
    assert.deepEqual(stop(), ["Ticket T1", "Weak-point check"]);
    await work();
    assert.deepEqual(stop({ ...continued, ...aborted }), [], "the user stopped the agent");
  });
}

worldTest("an agent that has no work after a weak-point block is free at its next stop", async (world) => {
  const { stop, again, work } = await session(world, OPEN);
  await world.write("quiet-cli.mjs", HIGH);
  await work(EDIT);
  assert.deepEqual(stop(), ["Ticket T1", "Weak-point check"]);
  await work(said("assistant", [{ type: "text", text: "I wait for the build." }]));
  assert.deepEqual(again(), []);
});

worldTest("a change that the hook cannot see in the transcript is work for the high-assurance block, not for the notes check", async (world) => {
  const { stop, again, work } = await session(world, OPEN);
  const script = call("Bash", { command: "python repair.py" });
  assert.deepEqual(stop(), ["Weak-point check"]);
  await work(script);
  assert.deepEqual(again(), []);

  await world.write("quiet-cli.mjs", HIGH);
  await work(said("user", "Go on."));
  assert.deepEqual(stop(), ["Ticket T1", "Weak-point check"]);
  await work(script);
  assert.deepEqual(again(), ["Ticket T1"]);
  await work(script);
  assert.deepEqual(again(), []);
});

worldTest("the work after the request for a list gets the other checks too", async (world) => {
  const start = spawnSync(process.execPath, [path.join(scripts, "weak-points.mjs"), "--skill-start"], { encoding: "utf8", env: world.env(), input: '{"session_id":"s1","prompt":"/plan-and-advance do X"}' });
  assert.equal(start.status, 0, start.stderr);
  const transcript = await world.write("transcript.jsonl", "");
  const stop = (extra = {}) => checksIn(world.stop({ transcript_path: transcript, ...extra }));
  assert.deepEqual(stop(), ["The skill plan-and-advance started"]);
  world.link([await world.write("list.md", table(fixed("W1")))]);
  await fs.appendFile(transcript, EDIT);
  assert.deepEqual(stop(CONTINUED), ["Notes check"]);
});

worldTest("when the hook cannot know if work came after its block, the high-assurance block comes one time more, and the cause is not silent", async (world) => {
  const { transcript, stop, again, work } = await session(world, OPEN);
  await world.write("quiet-cli.mjs", HIGH);
  const gone = { transcript_path: `${transcript}.gone` };
  assert.deepEqual(stop(gone), ["Ticket T1", "Weak-point check"]);
  assert.match(world.stderr, /Cannot read the transcript: ENOENT.*transcript\.jsonl\.gone/);
  assert.deepEqual(stop({ ...gone, ...CONTINUED }), ["Ticket T1"]);
  assert.deepEqual(stop({ ...gone, ...CONTINUED }), []);

  // Half a line at the end, and a line that is no JSON: the hook reads the other lines and tells it.
  await work(EDIT.slice(0, 20));
  assert.deepEqual(stop(), ["Ticket T1", "Weak-point check"]);
  await work(EDIT.slice(20), "no JSON\n", EDIT);
  await world.write("quiet-cli.mjs", QUIET);
  assert.deepEqual(again(), ["Notes check"]);
  assert.match(world.stderr, /Cannot read 2 lines of the transcript: /);

  // A new transcript is shorter than the position of the block, so each line in it is newer.
  await work(said("user", "Go on."));
  assert.deepEqual(stop(), ["Weak-point check"]);
  await fs.writeFile(transcript, EDIT);
  assert.deepEqual(again(), ["Notes check"]);
});

worldTest("a record of the last block that the hook cannot use gives no endless loop, and the block has the cause", async (world) => {
  const { stop, again, work } = await session(world, OPEN);
  await world.write("quiet-cli.mjs", HIGH);
  await stop();
  // A test uses the place of the record only to break it.
  const record = path.join(world.root, "home", ".ycm-harness", "weak-points", "s1", "last-block");
  await fs.writeFile(record, "{");
  await work(EDIT);
  const broken = world.stop();
  assert.deepEqual(checksIn(broken), ["Ticket T1", "Weak-point check"]);
  assert.match(broken.reason!, /Cannot read .*s1.*JSON/);

  await fs.rm(record);
  await fs.mkdir(record);
  await work(EDIT);
  const blocked = world.stop();
  assert.match(blocked.reason!, /Cannot read .*EISDIR/);
  assert.match(blocked.reason!, /Cannot save .*last-block: EISDIR/);
  await work(EDIT);
  assert.deepEqual(again(), []);
  await fs.rmdir(record);
  assert.deepEqual(stop(), ["Ticket T1", "Weak-point check"]);
  await work(EDIT);
  assert.deepEqual(again(), ["Ticket T1"], "repaired");
});

worldTest("YCM_WEAK_POINTS_CHECK=off stops the check", async (world) => {
  const list = await world.write("list.md", table(OPEN));
  assert.match(world.link([list]).stdout, /^The Stop hook reads this copy of the list at each stop/);
  for (const value of ["off", "OFF", "0", "false"]) {
    const env = { YCM_WEAK_POINTS_CHECK: value };
    assert.deepEqual(world.stop({}, { env }), {}, value);
    assert.equal(world.stderr, "", value);
    assert.match(world.link([list], { env }).stdout, /^YCM_WEAK_POINTS_CHECK is off, so the Stop hook does not read this list/, value);
  }
  assert.deepEqual(named(world.stop({}, { env: { YCM_WEAK_POINTS_CHECK: "on" } })), [OPEN_LINE]);
});

worldTest("the link command removes the folder of an old session whose lists are closed, and of no other session", async (world) => {
  const folders = path.join(world.root, "home", ".ycm-harness", "weak-points");
  const closed = await world.write("closed.md", `${table(W3)}\nClosed: 2026-12-31\n`);
  const open = await world.write("open.md", table(OPEN));
  // Each stop changes the folder of its session.
  const lastStop = async (session: string, days: number) => {
    const then = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    await fs.utimes(path.join(folders, session), then, then);
  };
  for (const [session, list, days] of [["old-closed", closed, 91], ["old-open", open, 91], ["new-closed", closed, 89]] as const) {
    assert.equal(world.link([list], { session }).status, 0);
    await lastStop(session, days);
  }
  assert.equal(world.link([open]).status, 0);
  assert.deepEqual((await fs.readdir(folders)).sort(), ["new-closed", "old-open", "s1"]);

  const broken = await world.write("home/.ycm-harness/weak-points/broken/x.json", "{");
  await lastStop("broken", 91);
  const { status, stdout } = world.link([open]);
  assert.equal(status, 0);
  assert.ok(stdout.includes(broken), stdout);
  assert.deepEqual(named(world.stop()), [OPEN_LINE]);
});

worldTest("the link command says what the Stop hook will find, and what it cannot know", async (world) => {
  const repo = path.join(world.root, "repo");
  const list = await world.write("repo/list.md", table(OPEN, W1, W2));
  const run = (env: NodeJS.ProcessEnv = {}) => {
    const { status, stdout, stderr } = world.link([list], { env });
    assert.deepEqual([status, stderr], [0, ""]);
    return stdout;
  };
  const outside = run();
  assert.match(outside, /^Weak points: 1 open or not complete \(W9\), 1 in work \(W1\), 1 later\. The list is not closed: .*list\.md$/m);
  assert.ok(outside.split("\n").includes(OPEN_LINE), outside);
  assert.match(outside, /Cannot read the Git history of the list: .*not a git repository/);
  assert.match(run({ PATH: world.root, Path: world.root }), /Cannot read the Git history of the list: .*ENOENT/, "no git program");

  git(world.root, "init", "-qb", "main", "repo");
  git(repo, "commit", "-qm", "first", "--allow-empty");
  assert.match(run(), /No commit has this list yet/);
  git(repo, "checkout", "-qb", "other");
  git(repo, "commit", "-qm", "second", "--allow-empty");
  git(repo, "checkout", "-q", "main");
  git(repo, "merge", "-q", "--no-ff", "-m", "a merge without the list", "other");
  assert.match(run(), /No commit has this list yet/);
  git(repo, "add", "list.md");
  git(repo, "commit", "-qm", "list");
  assert.doesNotMatch(run(), /Git history|No commit/);

  await world.write("repo/list.md", `${table(OPEN.replace("| open |", "| fixed |").replace("| |", "| Proof: abc1234 |"), W1.replace("in work", "fixed").replace("Who", "Proof"), W2)}\nClosed: 2026-12-31\n`);
  assert.match(run(), /^The list is closed: .*list\.md$/m);
  await fs.rm(repo, { recursive: true });
  assert.deepEqual(world.stop(), {}, "the worktree of the closed list went away before the next stop");
});

const plugin = path.join(scripts, "..");

/** The host runs a command of its shipped hook file in the workspace root, with the plugin folder filled in. */
function shipped(world: World, command: string, payload: Record<string, unknown>, env: NodeJS.ProcessEnv = {}) {
  return spawnSync(command.replace(/\$\{(CLAUDE|CURSOR)_PLUGIN_ROOT\}/g, plugin), {
    cwd: world.root, encoding: "utf8", shell: true, env: world.env(env), input: JSON.stringify(payload),
  });
}
const hookFile = async (name: string) => JSON.parse(await fs.readFile(path.join(plugin, "hooks", name), "utf8")) as { hooks: Record<string, any[]> };

const WANTED = /plan-and-advance started in this session, but no weak-point list is linked.*node ".*weak-points\.mjs" <list\.md>/s;

worldTest("Claude Code: when plan-and-advance starts, the Stop hook asks for a list until one is linked", async (world) => {
  const { hooks } = await hookFile("hooks-claude.json");
  /** Each hook of the event that has the matcher. The payloads have the shape of the real program. */
  const run = (event: string, matcher: string | undefined, payload: Record<string, unknown>, env?: NodeJS.ProcessEnv) =>
    hooks[event]!.filter((group) => group.matcher === matcher).flatMap((group) => group.hooks as Array<{ command: string }>)
      .map(({ command }) => shipped(world, command, { session_id: "s1", hook_event_name: event, ...payload }, env));
  /** The model starts a skill. */
  const model = (skill: string, env?: NodeJS.ProcessEnv) => run("PreToolUse", "Skill", { tool_name: "Skill", tool_input: { skill, args: "do X" }, tool_use_id: "t" }, env);
  /** The user types a prompt. */
  const user = (prompt: string) => assert.deepEqual(run("UserPromptSubmit", undefined, { prompt }).map(({ status, stderr }) => [status, stderr]), [[0, ""]]);
  const quiet = (runs: ReturnType<typeof run>) => assert.deepEqual(runs.map(({ status, stdout, stderr }) => [status, stdout, stderr]), [[0, "", ""]]);

  quiet(model("ycm-harness:owner-check"));
  for (const prompt of ["Fix the button.", "Why did /ycm-harness:plan-and-advance make no list?", "Why did $plan-and-advance make no list?", "/ycm-harness:owner-check", "/plan-and-advance-more"]) user(prompt);
  assert.deepEqual(world.stop(), {}, "the skill did not start");

  quiet(model("ycm-harness:plan-and-advance"));
  assert.match(world.stop().reason!, WANTED);
  const second = world.stop(CONTINUED);
  assert.equal(second.decision, undefined);
  assert.match(second.systemMessage!, WANTED);
  assert.deepEqual(world.stop({ session_id: "s2" }), {}, "another session");

  const list = await world.write("list.md", table(W3));
  world.link([list]);
  assert.equal(world.stop().decision, undefined);
  user("/ycm-harness:plan-and-advance do more");
  assert.equal(world.stop().decision, undefined, "the list of this session is still in use");

  await world.write("list.md", `${table(W3)}\nClosed: 2026-12-31\n`);
  assert.deepEqual(world.stop(), {});
  user("/ycm-harness:plan-and-advance do Y");
  const again = world.stop();
  assert.match(again.reason!, WANTED, "new work after a closed list");
  // The user cancels the work. The message says how to end the request.
  await fs.rm(/If there is no work \(.*\), delete (.+)\.$/m.exec(again.reason!)![1]!);
  assert.deepEqual(world.stop(), {});

  user("/plan-and-advance do Z");
  world.link([await world.write("list-2.md", table(W2))]);
  assert.equal(world.stop().decision, undefined);
  await world.write("list-2.md", `${table(W2)}\nClosed: 2026-12-31\n`);
  quiet(model("ycm-harness:plan-and-advance"));
  assert.match(world.stop().reason!, WANTED, "new work in the turn that closed the list");

  const [failed] = model("ycm-harness:plan-and-advance", { YCM_HARNESS_HOME: list });
  assert.notEqual(failed!.status, 0);
  assert.match(failed!.stderr, /^weak-points: .*ENOTDIR/, "the user sees why the hook cannot ask for a list");
});

worldTest("Codex: a prompt that names $plan-and-advance starts the skill, and the STE reminder stays", async (world) => {
  const submit = (prompt: string, env?: NodeJS.ProcessEnv) =>
    shipped(world, 'node "${CLAUDE_PLUGIN_ROOT}/scripts/ste-reminder-hook.mjs"', { session_id: "s1", turn_id: "t", hook_event_name: "UserPromptSubmit", prompt }, env);
  submit("Use $owner-check on X.");
  assert.deepEqual(world.stop(), {});
  for (const prompt of ["Use $plan-and-advance to do X.", "[$ycm-harness:plan-and-advance](skill://x/SKILL.md) do X"]) {
    const run = submit(prompt);
    assert.deepEqual([run.status, run.stderr], [0, ""]);
    assert.match(run.stdout, /^ASD-STE100 ACTIVE.*\n$/);
    assert.match(world.stop({ turn_id: "t" }).reason!, WANTED, prompt);
    // In a main thread, Codex gives its shell the same id in two variables.
    const link = world.link([await world.write("list.md", table(OPEN))], { env: { CLAUDE_CODE_SESSION_ID: undefined, CODEX_SESSION_ID: "s1", CODEX_THREAD_ID: "s1" } });
    assert.deepEqual([link.status, link.stderr], [0, ""]);
    assert.deepEqual(named(world.stop({ turn_id: "t" })), [OPEN_LINE]);
    await fs.rm(path.join(world.root, "home"), { recursive: true });
  }
  const failed = submit("$plan-and-advance", { YCM_HARNESS_HOME: path.join(world.root, "quiet-cli.mjs") });
  assert.equal(failed.status, 0);
  assert.match(failed.stdout, /^ASD-STE100 ACTIVE.*\nThe Stop hook cannot ask for a weak-point list in this session: .*ENOTDIR/, "the agent reads this output");
});

worldTest("Cursor: the shipped commands ask for a list and check it, from the workspace root", async (world) => {
  const { hooks } = await hookFile("hooks-cursor.json");
  // Cursor starts most plugin hooks in the plugin folder, but `stop` in the workspace root, and it fills in the variable.
  const run = (event: string, payload: Record<string, unknown>) => shipped(world, hooks[event]![0].command, { hook_event_name: event, conversation_id: "s1", ...payload });
  const stop = () => {
    const { status, stdout, stderr } = run("stop", { status: "completed", loop_count: 0 });
    assert.equal(status, 0, stderr);
    return JSON.parse(stdout) as Output;
  };
  const submit = (prompt: string) => {
    const { status, stdout, stderr } = run("beforeSubmitPrompt", { prompt, attachments: [] });
    assert.deepEqual([status, stdout, stderr], [0, "", ""], "no answer: the prompt goes on");
  };
  for (const prompt of ["Fix the button.", "Why did $plan-and-advance make no list?"]) submit(prompt);
  assert.deepEqual(stop(), {}, "only Codex starts a skill by a name with $");
  submit("/plan-and-advance do X");
  assert.match(stop().followup_message!, WANTED);
  world.link([await world.write("list.md", table(OPEN))]);
  assert.deepEqual(named(stop()), [OPEN_LINE]);
});

worldTest("a skill start that the hook cannot read is not silent", async (world) => {
  for (const [input, cause] of [["", /JSON/], ['{"prompt":"/plan-and-advance"}', /no session id/]] as const) {
    const run = spawnSync(process.execPath, [path.join(scripts, "weak-points.mjs"), "--skill-start"], { encoding: "utf8", env: world.env(), input });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /^weak-points: /);
    assert.match(run.stderr, cause);
  }
});

worldTest("the command and the example list of the plan-and-advance skill work with the Stop hook", async (world) => {
  const folder = path.join(plugin, "skills", "plan-and-advance");
  const skill = await fs.readFile(path.join(folder, "SKILL.md"), "utf8");
  const script = /node "<this skill dir>\/(\S+weak-points\.mjs)" <list\.md>/.exec(skill)?.[1] ?? "no command";
  assert.equal(path.resolve(folder, script), path.resolve(scripts, "weak-points.mjs"));

  const example = /^```markdown\n(# Weak points[\s\S]*?)^```$/m.exec(skill.replaceAll("\r\n", "\n"))?.[1] ?? "no example";
  const list = await world.write("list.md", example);
  assert.equal(world.link([list]).status, 0);
  assert.deepEqual(named(world.stop()).map((line) => line.split(":")[0]), ["- W1 (open)"], "each other state of the example has its parts");
  await world.write("list.md", example.replace("| open |", "| fixed |").replace("| in work |", "| fixed |").replace("| |\n", "| Proof: commit abc1234. |\n").replace("Who:", "Proof:").replace("Closed:", "Closed: 2026-12-31"));
  assert.deepEqual(world.stop(), {}, "and its close line works");
});

worldTest("a line that the hook cannot read does not block a continued stop again when it only moves to another line", async (world) => {
  const write = (...above: string[]) => world.write("list.md", table(fixed("W1")) + ["", ...above, "a | b", ""].join("\n"));
  world.link([await write()]);
  assert.equal(world.stop().decision, "block");

  await write("A note.", "");
  assert.deepEqual(world.stop(CONTINUED).decision, undefined, "the same line, two lines lower");
  await write("c | d");
  assert.equal(world.stop(CONTINUED).decision, "block", "a new line that the hook cannot read");
});
