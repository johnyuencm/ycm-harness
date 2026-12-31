#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findHarnessCli } from "./harness-cli-path.mjs";
import { checkWeakPoints } from "./weak-points.mjs";

const input = (() => {
  try { return readFileSync(0, "utf8"); } catch { return ""; }
})();
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const payload = (() => {
  try { return JSON.parse(input); } catch { return undefined; }
})();
// Cursor sends `stop` with conversation_id/workspace_roots/loop_count and reads
// `followup_message`. Antigravity sends camelCase `hookEventName: "Stop"` with
// `continuationActive`/`transcriptPath` and reads `decision: "continue"`.
// Claude Code and Codex send `Stop` and read decision/reason.
const isCursor = payload?.hook_event_name === "stop";
const isAntigravity =
  typeof payload?.hookEventName === "string" &&
  (typeof payload?.conversationId === "string" ||
    typeof payload?.continuationActive === "boolean" ||
    Array.isArray(payload?.workspacePaths));
const antigravityNonNormalTermination =
  isAntigravity &&
  typeof payload?.terminationReason === "string" &&
  payload.terminationReason.length > 0 &&
  payload.terminationReason !== "NO_TOOL_CALL";
// Cursor also sends `stop` when the user or an error ended the turn. A block would start the agent again.
const aborted = antigravityNonNormalTermination ||
  (isCursor && typeof payload.status === "string" && payload.status !== "completed");
const continued = isCursor
  ? aborted || Number(payload?.loop_count ?? 0) > 0
  : isAntigravity
    ? payload?.continuationActive === true || antigravityNonNormalTermination
    : payload?.stop_hook_active === true;
// Cursor and Antigravity have no systemMessage field; for them only stderr carries a notice.
const hasSystemMessage = !isCursor && !isAntigravity;
const transcriptPath = [payload?.transcript_path, payload?.transcriptPath].find((value) => typeof value === "string");
// The CLI reads the state and answers at once. The limit only bounds a hung CLI. The Stop limit in hooks-claude.json
// is 60 s, so the wrapper still has time to report a time-out. YCM_HARNESS_STOP_TIMEOUT_MS can only make it shorter.
const DEFAULT_CLI_TIMEOUT_MS = 55_000;
// spawnSync throws on a negative or fractional time-out, so take only a whole number in (0, default) (TL low-5).
const envTimeoutMs = Math.trunc(Number(process.env.YCM_HARNESS_STOP_TIMEOUT_MS));
const CLI_TIMEOUT_MS = envTimeoutMs > 0 && envTimeoutMs < DEFAULT_CLI_TIMEOUT_MS ? envTimeoutMs : DEFAULT_CLI_TIMEOUT_MS;
const TIMEOUT_REASON = `ycm-harness: the Stop check did not finish in ${CLI_TIMEOUT_MS / 1000} s, so the high-assurance `
  + "check of this stop did not run. Run `ycm-harness status` to see if the CLI works.";

const WRITE_TOOLS = new Set([
  "Edit",
  "Write",
  "MultiEdit",
  "NotebookEdit",
  "StrReplace",
  "Delete",
  "EditNotebook",
  "apply_patch",
  "edit_file",
  "write_file",
  "write_to_file",
  "replace_file_content",
  "multi_replace_file_content",
]);
const SHELL_TOOLS = new Set(["Bash", "Shell", "run_command"]);
// `git -C <dir> push` is a write; `git merge-base` is a read.
const DURABLE_SHELL = /\bgit\s+(?:-[Cc]\s+\S+\s+)*(commit|push|merge|tag)(?![\w-])|\bgh\s+(pr|issue)\s+(create|comment|edit|merge|close|reopen)\b/;
const CODEX_CALLS = new Set(["function_call", "custom_tool_call", "local_shell_call"]);
const NOTES_REASON = "Notes check: this turn changed files or the tracker. Before you stop, confirm that everything "
  + "you would tell the user is recorded durably, not only in chat: findings, decisions, deferrals, hand-offs, next "
  + "steps and environment facts. Use the project's own places (run record or wiki, docs, journal; committed and "
  + "pushed), issue and PR comments for hand-offs, and the machine journal or memory for environment facts. Record "
  + "anything missing now. If you found anything that needs attention and is not fixed in this turn (a bug, a risk, "
  + "an owner decision, a deferred item), raise a GitHub issue for it in the repo it belongs to (`gh issue create`), "
  + "unless an open issue already covers it; link the issue in the run record. If everything is recorded, say where "
  + "in one line and stop.";

/** One transcript line → whether it starts a user turn, and its tool calls as { name, text }. */
function readEntry(entry) {
  if (!entry || typeof entry !== "object" || entry.isSidechain) return { calls: [] };
  // Antigravity transcript.jsonl: USER_INPUT starts a turn; PLANNER_RESPONSE carries tool_calls.
  if (entry.type === "USER_INPUT" || entry.source === "USER_EXPLICIT") {
    return { turnStart: true, calls: [] };
  }
  if (entry.type === "PLANNER_RESPONSE" && Array.isArray(entry.tool_calls)) {
    return {
      calls: entry.tool_calls.map((tc) => ({
        name: String(tc?.name ?? ""),
        text: String(tc?.args?.CommandLine ?? tc?.args?.command ?? ""),
      })),
    };
  }
  // Codex rollout: each task starts with event_msg task_started; calls are response_items.
  if (entry.type === "event_msg") {
    return { turnStart: entry.payload?.type === "task_started" || entry.payload?.type === "user_message", calls: [] };
  }
  if (entry.type === "response_item") {
    const item = entry.payload ?? {};
    if (!CODEX_CALLS.has(item.type)) return { calls: [] };
    const text = JSON.stringify(item.arguments ?? item.input ?? item.action ?? "");
    const name = item.type === "local_shell_call" ? "Shell" : String(item.name ?? "");
    return { calls: [{ name, text, codex: true }] };
  }
  // Claude Code (`type`) and Cursor (`role`) share message.content blocks.
  const role = entry.type ?? entry.role;
  const content = entry.message?.content;
  const isToolResult = Array.isArray(content) && content.some((block) => block?.type === "tool_result");
  if (role === "user" && !entry.isMeta && !isToolResult) return { turnStart: true, calls: [] };
  if (role !== "assistant" || !Array.isArray(content)) return { calls: [] };
  return {
    calls: content
      .filter((block) => block?.type === "tool_use")
      .map((block) => ({ name: String(block.name ?? ""), text: String(block.input?.command ?? "") })),
  };
}

function isDurable({ name, text, codex }) {
  if (WRITE_TOOLS.has(name)) return true;
  if (SHELL_TOOLS.has(name)) return DURABLE_SHELL.test(text);
  // Codex wraps shell and patches in exec/function calls, so read the call text.
  return codex === true && (DURABLE_SHELL.test(text) || /\*\*\* (Begin Patch|Add File|Update File|Delete File)/.test(text));
}

/** The size of the transcript now. Null: this stop cannot know it. */
function transcriptSize() {
  if (transcriptPath === undefined) return null;
  try { return statSync(transcriptPath).size; } catch (error) {
    process.stderr.write(`Cannot read the transcript: ${error.message}\n`);
    return null;
  }
}

/**
 * The tool calls of this turn, or each call after `position`: a size that the transcript had before. Undefined: nobody can know them.
 * A transcript only grows. So a position after its end is of another file, and each call in this file is newer.
 */
function toolCalls(position) {
  if (transcriptPath === undefined || position === null) return undefined;
  let lines;
  try {
    const bytes = readFileSync(transcriptPath);
    lines = bytes.subarray(position > bytes.length ? 0 : position).toString("utf8").split("\n");
  } catch (error) {
    process.stderr.write(`Cannot read the transcript: ${error.message}\n`);
    return undefined;
  }
  let calls = [];
  const errors = [];
  for (const line of lines.filter((text) => text.trim())) {
    let entry;
    try { entry = JSON.parse(line); } catch (error) { errors.push(error.message); continue; }
    const { turnStart, calls: more } = readEntry(entry);
    if (turnStart && position === undefined) calls = [];
    calls.push(...more);
  }
  if (errors.length) process.stderr.write(`Cannot read ${errors.length} lines of the transcript: ${errors[0]}\n`);
  return calls;
}

/**
 * Ask for a notes check when the work before this stop made durable changes (file writes, git or tracker writes).
 * Fails open: no transcript, an unreadable one, or YCM_NOTES_CHECK=off means no check. Only a `first` stop gets it.
 */
function notesCheck() {
  if (/^(off|0|false)$/i.test(process.env.YCM_NOTES_CHECK ?? "") || !first) return false;
  return (continued ? work : toolCalls())?.some(isDurable) === true;
}

function workspaceCwd() {
  if (isAntigravity) {
    if (typeof payload?.cwd === "string" && payload.cwd.trim()) return payload.cwd;
    if (Array.isArray(payload?.workspacePaths) && typeof payload.workspacePaths[0] === "string") {
      return payload.workspacePaths[0];
    }
  }
  return process.cwd();
}

/** Cursor and Antigravity payloads lack snake_case session_id/cwd; give the CLI the Stop shape it validates. */
function cliInput() {
  if (isCursor) {
    return JSON.stringify({
      session_id: String(payload.conversation_id ?? payload.generation_id ?? "cursor"),
      cwd: String(payload.workspace_roots?.[0] ?? process.cwd()),
      hook_event_name: "Stop",
      stop_hook_active: !first,
      last_assistant_message: "",
      ...(typeof payload.transcript_path === "string" ? { transcript_path: payload.transcript_path } : {}),
    });
  }
  if (isAntigravity) {
    return JSON.stringify({
      session_id: String(payload.conversationId ?? "antigravity"),
      cwd: workspaceCwd(),
      hook_event_name: "Stop",
      stop_hook_active: !first,
      last_assistant_message: "",
      ...(typeof payload.transcriptPath === "string" ? { transcript_path: payload.transcriptPath } : {}),
    });
  }
  return continued && first ? JSON.stringify({ ...payload, stop_hook_active: false }) : input;
}

function runCli() {
  const cli = findHarnessCli(scriptDir);
  if (!cli || payload === undefined) return undefined;
  const result = spawnSync(process.execPath, [cli, "hook", "stop"], {
    cwd: workspaceCwd(),
    encoding: "utf8",
    input: cliInput(),
    shell: false,
    timeout: CLI_TIMEOUT_MS,
    windowsHide: true,
  });
  if (result.error?.code === "ETIMEDOUT") return { timedOut: true };
  if (result.error || result.status !== 0 || !result.stdout) return undefined;
  try { return JSON.parse(result.stdout); } catch { return undefined; }
}

// The CLI warns, with a systemMessage and no decision, when a live goal names a removed tracker and no goal asks for
// enforcement. It never blocks. Claude Code and Codex show the message; Cursor and Antigravity have no such field, so only stderr has it.
const warning = (answer) => (typeof answer?.systemMessage === "string" && answer.decision === undefined ? answer.systemMessage : undefined);

function emit(reason, notice) {
  const output = reason === undefined
    ? {}
    : isCursor
      ? { followup_message: reason }
      : isAntigravity
        ? { decision: "continue", reason }
        : { decision: "block", reason };
  if (notice !== undefined) {
    process.stderr.write(`${notice}\n`);
    if (hasSystemMessage) output.systemMessage = notice;
  }
  process.stdout.write(`${JSON.stringify(output)}\n`);
  process.exit(0);
}

/** The texts that are there, as one text. */
const join = (...texts) => texts.filter(Boolean).join("\n\n") || undefined;

// A harness block (unverified high-assurance work) wins over the notes check. The CLI still runs on a
// continued stop, but its block is not passed on, also from an older CLI.
// The weak points go into the same block as the other checks, and they have their own rule for a continued stop.
const sessionId = isCursor ? payload.conversation_id : isAntigravity ? payload.conversationId : payload?.session_id;
const weak = sessionId ? checkWeakPoints(sessionId, { continued, aborted, position: transcriptSize }) : {};
// The time-out, the CLI block and the notes check come at the first stop of a turn. A weak-point block asks for work in the
// same turn, so the stop after that work is a first stop too. No work: the agent waits, and the stop is free. After a block of
// these checks alone, the next stop is not a first stop. So the chain ends when the agent makes no new open row.
const afterWeakBlock = continued && !aborted && weak.blockedAt !== undefined;
const work = afterWeakBlock ? toolCalls(weak.blockedAt) : [];
const first = !continued || work?.length !== 0;
const cli = runCli();
if (cli?.timedOut) {
  // The check did not run: block once; a continued stop only warns.
  if (!first) emit(weak.reason, join(TIMEOUT_REASON, weak.notice));
  process.stderr.write(`${TIMEOUT_REASON}\n`);
  emit(join(TIMEOUT_REASON, weak.reason), weak.notice);
}
if (cli?.decision === "block" && first) {
  if (hasSystemMessage) {
    process.stdout.write(`${JSON.stringify({ ...cli, reason: join(cli.reason, weak.reason) })}\n`);
    process.exit(0);
  }
  emit(join(String(cli.reason ?? cli.systemMessage ?? ""), weak.reason) ?? "");
}
// Without the tracker/CLI, do not make an optional hook a universal blocker;
// the live CLI applies high-assurance enforcement when available.
emit(join(weak.reason, notesCheck() ? NOTES_REASON : undefined), join(warning(cli), weak.notice));
