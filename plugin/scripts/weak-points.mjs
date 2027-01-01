#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isMainModule, scriptArgs, userHome } from "./harness-cli-path.mjs";

// What the last column of a row must have for its state.
const NEEDS = { open: [], "in work": ["Who", "Back"], later: ["Reason", "Issue", "Back"], fixed: ["Proof"] };

// The first way is the repair. `in work` costs less than `later`, so its line says who can have it.
const HOW = [
  "For each row, use the first line that is true:",
  "1. You can fix it: fix it now, in this turn. Then set it to `fixed`. Write `Proof:` (a check, a commit or a picture).",
  "2. A worker, a background run or a person does it already: set it to `in work`. Write `Who:` (not you) and `Back:` (the event that brings you back, for example its report).",
  "3. It waits for a dependency or an owner decision, or it has a lower priority: set it to `later`. Write `Reason:`, `Issue:` (a URL) and `Back:` (when it comes back).",
  "Write these parts in the last column. Do not delete a row. Commit the list. When each row is `fixed` or `later` and the work is complete, close the list with the line `Closed: YYYY-MM-DD`.",
].join("\n");
const RUN = `node "${fileURLToPath(import.meta.url)}"`;

// Each host gives the shell of its agent the id that its Stop payload has. An agent that runs inside another agent has more than one.
// Codex gives the id of its main thread in two variables.
const SESSION_VARS = ["CLAUDE_CODE_SESSION_ID", "CODEX_SESSION_ID", "CODEX_THREAD_ID", "CURSOR_CONVERSATION_ID", "ANTIGRAVITY_CONVERSATION_ID"];

/** The folder with one link file for each list of a session. Cursor gives its shell the id in this encoded form; a UUID stays as it is. */
const sessionDir = (id) => path.join(userHome(), ".ycm-harness", "weak-points", encodeURIComponent(id).replaceAll("%", "_").slice(0, 200));

const linkFiles = (dir) => readdirSync(dir).filter((name) => name.endsWith(".json")).map((name) => path.join(dir, name));
/** An empty `list` is the request for a list: the skill started. */
const linkFile = (dir, list) => path.join(dir, `${createHash("sha256").update(list).digest("hex").slice(0, 16)}.json`);

/** What a link file holds: the path of the list, the rows seen so far, and the problems that this turn was told. */
function readLink(file) {
  try {
    const link = JSON.parse(readFileSync(file, "utf8"));
    if (typeof link?.list === "string" && link.rows instanceof Object && Array.isArray(link.told)) return link;
    throw new Error("it is not a link that this script wrote");
  } catch (error) {
    throw new Error(`Cannot read ${file}, which links a weak-point list to this session: ${error.message}. Delete this file, then link the list again: ${RUN} <list.md>`, { cause: error });
  }
}

/** The rename keeps the old file when the write fails or is stopped. */
function saveLink(file, link) {
  writeFileSync(`${file}.tmp`, JSON.stringify(link));
  renameSync(`${file}.tmp`, file);
}

// The list holds only tables of weak points. The hook reads each row that Markdown shows to the reader: a row needs no first
// "|", and a table can be in a quote or a list. A line that looks like a row, but that it cannot read, counts as open.
const cellsOf = (line) => line.replace(/^(?:[\s>]|(?:[-*+]|\d+[.)])\s)+/, "").trimEnd().replace(/^\||(?<!\\)\|$/g, "")
  .split(/(?<!\\)\|/).map((cell) => cell.trim());
/** A word in a cell without its marks: **Id** or `open`. */
const plain = (cell = "") => cell.replace(/^[\s*_`~]+|[\s*_`~:]+$/g, "");
/** If the line has a border between cells. A "|" in a heading or in inline code is only text. */
const hasBorder = (line = "") => /(?<!\\)\|/.test(line.replace(/^\s*#.*|(`+).*?\1/g, ""));
/** The line below a table header: |---|:-:| */
const isRule = (line) => hasBorder(line) && cellsOf(line).every((cell) => /^:?-+:?$/.test(cell));
/** A heading, a list item, a line of marks or a line of HTML tags: it starts another block, so it ends a table. */
const BLOCK_START = /^(?:#{1,6}(?:\s|$)|(?:[-*+]|\d+[.)])\s|(?:[-*_]\s*){3,}$|(?:<\/?[a-z][\w-]*(?:\s[^<>]*)?\/?>\s*)+$)/i;
const CHECK_BOX = /^(?:[-*+]|\d+[.)])\s+\[[ x]\]\s/i;
const HTML_ROW = /^<(?:.*<)?tr\b/i;
const NO_ROW = "this is no row of a table with the columns Id and State; write it as a row there, or as plain text, with \\| for |";

/** The parts of the last column: "Who: A. Back: B." */
function partsOf(details) {
  const [, ...pieces] = details.split(/\b(Who|Back|Reason|Issue|Proof):/i);
  const parts = {};
  for (let i = 0; i < pieces.length; i += 2) parts[pieces[i].toLowerCase()] ??= pieces[i + 1];
  return parts;
}

/** A value that says nothing, such as "-", "TBD" or "next time", is no part. */
const isPart = (name, value = "") => name === "Issue" ? /https?:\/\/\S/.test(value)
  : !/^[^\p{L}\p{N}]*((tbd|todo|none|n\/a|nobody|later|soon|next time)[^\p{L}\p{N}]*)?$/iu.test(value);

const NAMES_NO_OTHER = new Set("me myself self i this the main lead agent session project manager next time turn now later soon".split(" "));
/** A `Who:` with only words for the agent itself, such as "me (the lead), next turn". With each other word, it can name a worker. */
const isOnlyYou = (who = "") => /\b(?:me|myself|self|i|this (?:agent|session))\b/i.test(who)
  && who.toLowerCase().match(/[\p{L}\p{N}]+/gu).every((word) => NAMES_NO_OTHER.has(word));

/** The text without its comments and code blocks: a table there is no table for the reader. The line numbers stay the same. */
const visible = (text) => text.replace(
  // A code block starts with 3 marks. With a "`" later in the same line, it is inline code. It ends at a line with only such marks.
  /^ {0,3}(?:<!(?=--)[^]*?-->|(([`~])\2{2,})(?!\2|(?<=`).*`)[^]*?^ {0,3}\1\2*[ \t]*$)/gm,
  (hidden) => hidden.replace(/.+/g, ""),
);

/**
 * Each row of the tables with the columns Id and State. `fault` says why a row is not settled. `closed`: the list has a close line.
 * A line that is no such row, but looks like one, is in `rows` too: with a fault, and with `stray`, because it has no id.
 */
function parse(text) {
  const rows = [];
  let [tables, closed, inTable, quotes, columns] = [0, false, false, 1];
  const lines = visible(text.replace(/^\uFEFF/, "")).split(/\r?\n/);
  lines.forEach((line, i) => {
    const flag = (fault) => rows.push({ id: `line ${i + 1}`, meets: line.trim(), fault, stray: true });
    const body = line.replace(/^[\s>]+/, "");
    const depth = line.slice(0, line.length - body.length).split(">").length;
    // In Markdown, each line directly below a table is a row of it, until an empty line or another block.
    const startsBlock = !body || BLOCK_START.test(body);
    if (startsBlock || depth !== quotes) inTable = false;
    quotes = depth;
    const isHeader = !inTable && !startsBlock && isRule(lines[i + 1]);
    if (CHECK_BOX.test(body)) return flag(NO_ROW);
    if (!isHeader && !hasBorder(line)) {
      const close = /^[\s>*_-]*closed:[\s*_]*(.*)$/i.exec(line)?.[1];
      if (close) closed = true;
      if (close && !/^\d{4}-\d\d-\d\d/.test(close)) flag("a close needs a date, YYYY-MM-DD");
      if (close === undefined && inTable && columns) flag("Markdown shows text directly below a table as a row; write its cells, or put an empty line above it");
      if (HTML_ROW.test(body)) flag(NO_ROW);
      return;
    }
    const cells = cellsOf(line);
    const names = cells.map((cell) => plain(cell).toLowerCase());
    const [idAt, stateAt] = [names.indexOf("id"), names.indexOf("state")];
    if (isHeader || (idAt >= 0 && stateAt >= 0)) {
      inTable = true;
      columns = idAt >= 0 && stateAt >= 0 ? { id: idAt, state: stateAt, meets: names.findIndex((_, at) => at !== idAt && at !== stateAt), count: cells.length } : undefined;
      if (columns) tables += 1;
      else flag(`this table has no ${[idAt < 0 && "Id", stateAt < 0 && "State"].filter(Boolean).join(" and no ")} column; give it both, or move it to another file`);
      return;
    }
    if (isRule(line) || (inTable && !columns)) return; // `rows` has the header of another table, but not each row of it.
    // Markdown shows a cell that is not there as an empty cell.
    const state = names[columns?.state] ?? "";
    const isState = Object.hasOwn(NEEDS, state);
    if (!columns || (!inTable && !isState)) return flag(NO_ROW);
    const [id, meets] = [plain(cells[columns.id]), cells[columns.meets] ?? ""];
    const parts = partsOf(cells[columns.count - 1] ?? "");
    const missing = isState ? NEEDS[state].filter((name) => !isPart(name, parts[name.toLowerCase()])) : [];
    const fault = !id ? "no id"
      : cells.length > columns.count ? `${cells.length} cells, the table has ${columns.count}; write \\| for a | in a cell`
      : !isState ? `unknown state "${state}"`
      : state === "open" ? "open"
      : !meets ? "no text"
      : state === "in work" && isOnlyYou(parts.who) ? "in work, but Who names only you, and you stop now"
      : missing.length ? `${state} without ${missing.join(", ")}` : undefined;
    // Without a known state, a line with fewer than 3 cells of text, or a line above a rule, can be a heading or a note.
    // The hook does not keep its id. If not, the repair of that line is a deleted row.
    if (id && (isState || (cells.filter(Boolean).length > 2 && !isRule(lines[i + 1])))) rows.push({ id, state, meets, fault });
    else flag(fault);
  });
  for (const row of rows) {
    const count = rows.filter((other) => other.id === row.id).length;
    if (count > 1) row.fault = `${count} rows have this id`;
    if (closed && !row.fault && row.state === "in work") row.fault = "in work, but the list is closed";
  }
  return { rows, tables, closed };
}

function readList(list) {
  try {
    const content = parse(readFileSync(list, "utf8"));
    if (!content.tables) throw new Error("it has no table with the columns Id and State");
    return content;
  } catch (error) {
    throw new Error(`Cannot read the weak-point list ${list}: ${error.message}`, { cause: error });
  }
}

/** The id and the text of each real row, for the day that the row is gone. */
const textsOf = (rows) => Object.fromEntries(rows.filter((row) => !row.stray).map((row) => [row.id, row.meets]));

/** The rows of each committed version of the list, so that a new session knows a row that is gone. `note`: why it cannot know. */
function readHistory(list) {
  // After "--follow" reads a rename, it looks only for the old name. So it must read all newer commits first: "--topo-order".
  // It also compares the list with each file of the project, to find a copy. A low limit stops that in a big project, where it is slow.
  // "-c" adds the diff of each merge commit whose list is not the list of one of its parents.
  const git = spawnSync("git", [
    "-C", path.dirname(list), "-c", "diff.renameLimit=20", "log", "--follow", "--topo-order", "-c",
    "--format=%x00", "--no-color", "--unified=1000000", "-p", "--", path.basename(list),
  ], { encoding: "utf8", maxBuffer: 1 << 28, timeout: 60_000, windowsHide: true });
  if (git.error || git.status !== 0) {
    return { note: `Cannot read the Git history of the list: ${git.error?.message ?? git.stderr.trim()}. A row that was deleted before now is not known.` };
  }
  if (!/^@@/m.test(git.stdout)) return { note: "No commit has this list yet. Commit it, so that another session can find it." };
  // "--follow" also follows a copy, but the list that a new list looks like is another list: the history ends there.
  const diffs = git.stdout.replace(/^(copy from [^\0]*)[^]*/m, "$1").split("\0");
  // The newest commit comes first.
  return { rows: Object.assign({}, ...diffs.reverse().map((diff) => textsOf(parse(listAfter(diff)).rows))) };
}

/**
 * The list after a commit. With so much context, its diff has each line of the list, with one mark for each parent of the
 * commit: "+" or " ". The hunk header has one "@" more than there are parents. A commit that deletes the list has no such line.
 */
function listAfter(diff) {
  const [hunk = "", parents = ""] = /^@(@+) [^]*/m.exec(diff) ?? [];
  return Array.from(hunk.matchAll(new RegExp(`^[+ ]{${parents.length}}(.*)$`, "gm")), ([, line]) => line).join("\n");
}

/**
 * The same list in the other worktrees of its Git project: each file with the same path there, and with a row of this list.
 * Without such a row, it is the list of other work. `texts`: the rows that this list has or had.
 * It reads the files of gitrepository-layout(5). A Git command takes 0.1 s, at each stop.
 */
function copiesOf(list, texts) {
  let top = path.dirname(list);
  while (!existsSync(path.join(top, ".git"))) {
    if (top === path.dirname(top)) return []; // The list is not in a Git project.
    top = path.dirname(top);
  }
  const read = (...parts) => readFileSync(path.join(...parts), "utf8").trim();
  let git = path.join(top, ".git");
  // In a linked worktree and in a submodule, ".git" is a file with the path of the Git folder.
  if (!statSync(git).isDirectory()) git = path.resolve(top, read(git).replace(/^gitdir: /, ""));
  if (existsSync(path.join(git, "commondir"))) git = path.resolve(git, read(git, "commondir"));
  const records = path.join(git, "worktrees");
  const linked = existsSync(records) ? readdirSync(records).map((name) => path.resolve(records, name, read(records, name, "gitdir"), "..")) : [];
  // The Git folder of a submodule is not in its main worktree, but its config has the path.
  const main = path.resolve(git, /^\s*worktree = "?([^"]*?)"?$/m.exec(read(git, "config"))?.[1] ?? "..");
  return [main, ...linked].map((folder) => path.join(folder, path.relative(top, list))).filter((file) => existsSync(file))
    .map((file) => realpathSync.native(file)).filter((file) => file !== list)
    .map((file) => ({ file, rows: parse(readFileSync(file, "utf8")).rows.filter((row) => !row.stray) }))
    .filter(({ rows }) => rows.some((row) => row.meets === texts[row.id]));
}

/** One line for the user, at each stop that is permitted. It names each row that somebody must fix or fixes now. */
function statusOf(rows, closed, list) {
  const groups = ["open or not complete", "in work", "later", "fixed"];
  const counts = groups.flatMap((group, i) => {
    const members = rows.filter((row) => (row.fault ? groups[0] : row.state) === group);
    return members.length ? [`${members.length} ${group}${i < 2 ? ` (${members.map((row) => row.id).join(", ")})` : ""}`] : [];
  });
  return `Weak points: ${counts.join(", ") || "no rows"}. The list ${closed ? "has a close line that is not valid" : "is not closed"}: ${list}`;
}

/** Nothing to tell. */
const CLOSED = { closed: true, count: 0, key: "" };
/** One text for the block and for the user. */
const problem = (text) => ({ count: 0, key: text, text, status: text });

/** What a linked list says now, with the rows that it had before, and with those that only a copy in another worktree has. */
function listState({ list, rows: known, closed: wasClosed }) {
  const { rows, closed } = readList(list);
  const add = (id, meets, fault) => { if (!rows.some((row) => row.id === id)) rows.push({ id, meets, fault }); };
  try {
    // After the close, a new row in another copy is of other work.
    const copies = wasClosed && closed ? [] : copiesOf(list, { ...known, ...textsOf(rows) });
    for (const { file, rows: others } of copies) for (const { id, meets } of others) add(id, meets, `only in ${file}`);
  } catch (error) {
    rows.push({ id: "other worktrees", meets: error.message, fault: "cannot look there for copies of this list", stray: true });
  }
  const hint = rows.some((row) => row.fault?.startsWith("only in "))
    ? [`Only the linked copy of a list counts. Add such a row to it, or link the other copy: ${RUN} <its path>`] : [];
  for (const [id, meets] of Object.entries(known)) add(id, meets, "deleted; put the row back");
  const problems = rows.filter((row) => row.fault);
  if (closed && !problems.length) return { ...CLOSED, known: textsOf(rows) };
  return {
    known: textsOf(rows),
    count: problems.length,
    // The id of a stray line is its line number, which an edit above it changes. Its text names it.
    key: problems.map((row) => `${row.stray ? row.meets : row.id}: ${row.fault}`).sort().join("\n"),
    text: problems.length ? [list, ...problems.map((row) => `- ${row.id} (${row.fault}): ${row.meets}`), ...hint].join("\n") : undefined,
    status: statusOf(rows, closed, list),
  };
}

function linkState(link, file) {
  if (!link.list) {
    return { known: {}, ...problem("The skill plan-and-advance started in this session, but no weak-point list is linked since then. "
      + `Make the list as the skill says, commit it, then link it: ${RUN} <list.md>\n`
      + `If there is no work (the user only asked a question, or cancelled the work), delete ${file}.`) };
  }
  try {
    return listState(link);
  } catch (error) {
    // The worktree of a closed list can go away.
    if (link.closed && error.cause.code === "ENOENT") return { known: link.rows, ...CLOSED };
    return { known: link.rows, ...problem(`${error.message}. Put it back, or link it at its new place: ${RUN} <new path> --was "${link.list}"`) };
  }
}

/** A problem that the hook cannot record as told, so only the first stop of a turn can block for it. */
const unrecorded = (text, { continued }) => ({ ...problem(text), isNew: !continued });

/**
 * One list of the session. `isNew`: this turn was not told this set of problems before. The link file keeps the sets
 * that it was told, so a chain of continued stops ends: each block needs a list that is not the same as at any block before.
 */
function checkList(file, stop) {
  let link;
  try {
    link = readLink(file);
  } catch (error) {
    return unrecorded(error.message, stop);
  }
  const state = linkState(link, file);
  const told = stop.continued ? link.told : [];
  const isNew = !stop.aborted && state.key !== "" && !told.includes(state.key);
  try {
    saveLink(file, { list: link.list, rows: state.known, told: isNew ? [...told, state.key] : told, closed: state.closed });
  } catch (error) {
    const note = `Cannot save ${file}: ${error.message}. The weak-point check needs this file to find a deleted row.`;
    return { ...state, ...unrecorded([state.text, note].filter(Boolean).join("\n\n"), stop), count: state.count };
  }
  return { ...state, isNew };
}

/** The record of a block goes away before its use. If it stays, the other checks block again and again. */
function takeRecord(file) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return undefined; // This check did not block the last stop.
    throw error;
  }
  rmSync(file, { force: true });
  return JSON.parse(text);
}

const isOff = () => /^(off|0|false)$/i.test(process.env.YCM_WEAK_POINTS_CHECK ?? "");

/**
 * What the Stop hook says about the lists of this session: `reason` blocks the stop, `notice` only tells the user.
 * A block asks for work, and the other checks of the Stop hook must see that work. So the next stop gets `blockedAt`: the
 * position that `stop.position()` gave at the block. It is undefined if this check did not block the last stop.
 */
export function checkWeakPoints(sessionId, stop) {
  if (isOff()) return {};
  const dir = sessionDir(sessionId);
  const record = path.join(dir, "last-block");
  const lists = [];
  let blockedAt;
  try {
    lists.push(...linkFiles(dir).map((file) => checkList(file, stop)));
    blockedAt = takeRecord(record);
  } catch (error) {
    if (error.code === "ENOENT") return {}; // This session has no list.
    lists.push(unrecorded(`Cannot read ${dir}, which links the weak-point lists to this session: ${error.message}`, stop));
  }
  if (!lists.some((list) => list.isNew)) return { blockedAt, notice: lists.map((list) => list.status).filter(Boolean).join("\n") || undefined };
  const count = lists.reduce((sum, list) => sum + list.count, 0);
  const how = count ? [`Weak-point check: ${count} ${count === 1 ? "row is" : "rows are"} open or not complete. ${HOW}`] : [];
  const texts = [...how, ...lists.map((list) => list.text).filter(Boolean)];
  try {
    writeFileSync(record, JSON.stringify(stop.position()));
  } catch (error) {
    texts.push(`Cannot save ${record}: ${error.message}. The other checks of the next stop need this file.`);
  }
  return { blockedAt, reason: texts.join("\n\n") };
}

/** The user starts the skill with a "/" command (Claude Code, Cursor), or with a "$" name anywhere in the prompt (Codex). */
const SKILL_START = { command: /^\s*\/([\w-]+:)?plan-and-advance(?![\w-])/, name: /\$([\w-]+:)?plan-and-advance(?![\w-])/ };

/**
 * For the payload of a prompt, or of the Skill tool of Claude Code, when the model starts the skill: from then on the
 * Stop hook asks for a list, until one is linked. A list that is not closed is enough.
 */
export function onSkillStart({ session_id: session, conversation_id: cursorSession, turn_id: codexTurn, prompt, tool_input: input }) {
  if (!(codexTurn ? SKILL_START.name : SKILL_START.command).test(prompt ?? `/${input?.skill}`)) return;
  if (!session && !cursorSession) throw new Error("the hook payload has no session id");
  const dir = sessionDir(cursorSession ?? session);
  mkdirSync(dir, { recursive: true });
  if (linkFiles(dir).every((file) => linkState(readLink(file), file).closed)) saveLink(linkFile(dir, ""), { list: "", rows: {}, told: [] });
}

/** The folder of a session with no stop for 90 days goes away, if each list there is closed. Returns why it cannot check a folder. */
function removeOldSessions(root) {
  return readdirSync(root).map((name) => path.join(root, name)).flatMap((dir) => {
    try {
      const isOld = Date.now() - statSync(dir).mtimeMs > 90 * 24 * 60 * 60 * 1000;
      if (isOld && linkFiles(dir).every((file) => readLink(file).closed)) rmSync(dir, { recursive: true });
      return [];
    } catch (error) {
      return [`Cannot check if the folder of an old session can go away: ${error.message}`];
    }
  });
}

function link(args) {
  const { positionals, values: { was } } = parseArgs({ args, allowPositionals: true, options: { was: { type: "string" } } });
  if (positionals.length !== 1) throw new Error("usage: node weak-points.mjs <list.md> [--was <its old path>]");
  const dirs = [...new Set(SESSION_VARS.map((name) => process.env[name]).filter(Boolean).map(sessionDir))];
  if (!dirs.length) {
    throw new Error(`no session id in the environment (${SESSION_VARS.join(", ")}), so no Stop hook can find the list. Read the list yourself before each stop.`);
  }
  const present = (list) => dirs.map((dir) => linkFile(dir, list)).filter((file) => existsSync(file));
  const list = realpathSync.native(path.resolve(positionals[0]));
  const old = was === undefined ? [] : present(path.resolve(was));
  if (was !== undefined && !old.length) throw new Error(`"${was}" is not a linked list of this session. Use the path that the Stop hook printed.`);
  const { rows } = readList(list);
  const history = readHistory(list);
  // One list has one link. So a link to a copy in another worktree takes the place of the link that the list had.
  const [moved, stays] = [[], []];
  try {
    moved.push(...copiesOf(list, { ...history.rows, ...textsOf(rows) }).map(({ file }) => file).filter((file) => present(file).length));
  } catch (error) {
    stays.push(`Cannot look for a copy of this list in the other worktrees: ${error.message}. If this session has a link to such a copy, that link stays. Repair the cause, then link this list again.`);
  }
  old.push(...moved.flatMap(present));
  const links = new Map([...old, ...present(list)].map((file) => [file, readLink(file)]));
  const state = listState({ list, rows: Object.assign({}, history.rows, ...[...links.values()].map((link) => link.rows)) });
  const files = dirs.map((dir) => linkFile(dir, list));
  for (const file of files) {
    mkdirSync(path.dirname(file), { recursive: true });
    const told = [...links].filter(([from]) => path.dirname(from) === path.dirname(file)).flatMap(([, link]) => link.told);
    saveLink(file, { list, rows: state.known, told, closed: state.closed });
  }
  for (const file of new Set([...old, ...present("")])) if (!files.includes(file)) rmSync(file);
  const reader = isOff()
    ? "YCM_WEAK_POINTS_CHECK is off, so the Stop hook does not read this list. Read it yourself before each stop."
    : "The Stop hook reads this copy of the list at each stop of this session. Edit only this copy: the state of a row in the copy of another worktree does not count.";
  const from = moved.map((file) => `The link of ${file} moved to this copy.`).join("\n");
  const notes = [...stays, history.note, ...removeOldSessions(path.dirname(dirs[0]))];
  process.stdout.write(`${[reader, from, state.status ?? `The list is closed: ${list}`, state.text, ...notes].filter(Boolean).join("\n\n")}\n`);
}

if (isMainModule(import.meta.url)) {
  const args = scriptArgs(import.meta.url);
  try {
    if (args[0] === "--skill-start") onSkillStart(JSON.parse(readFileSync(0, "utf8")));
    else link(args);
  } catch (error) {
    process.stderr.write(`weak-points: ${error.message}\n`);
    process.exitCode = 1;
  }
}
