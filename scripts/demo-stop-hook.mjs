#!/usr/bin/env node
// Demo: feed the real Stop hook four fake turns and print what the agent and the user see.
// Run: node scripts/demo-stop-hook.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scripts = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "plugin", "scripts");
const dir = mkdtempSync(path.join(os.tmpdir(), "ycm-demo-"));
// YCM_HARNESS_CLI points nowhere, so only the self-contained checks run. The demo session keeps its state in the temp folder.
const env = { ...process.env, YCM_HARNESS_CLI: path.join(dir, "none"), YCM_HARNESS_HOME: dir, CLAUDE_CODE_SESSION_ID: "demo" };

const user = (text) => ({ type: "user", message: { content: text } });
const tool = (name, input) => ({ type: "assistant", message: { content: [{ type: "tool_use", name, input }] } });

const turns = {
  "read-only turn (no check)": [user("What does main.ts do?"), tool("Read", { file_path: "src/main.ts" })],
  "turn that edits and pushes (check fires)": [
    user("Fix the back button"),
    tool("Edit", { file_path: "src/nav.ts" }),
    tool("Bash", { command: "git commit -am 'fix(nav): one back press' && git push" }),
  ],
};

function stop(label, entries) {
  const transcript = path.join(dir, "transcript.jsonl");
  writeFileSync(transcript, entries.map((e) => JSON.stringify(e)).join("\n"));
  const payload = JSON.stringify({ hook_event_name: "Stop", session_id: "demo", cwd: dir, transcript_path: transcript });
  const run = spawnSync(process.execPath, [path.join(scripts, "stop-hook.mjs")], { input: payload, encoding: "utf8", cwd: dir, env });
  const out = JSON.parse(run.stdout || "{}");
  console.log(`\n▶ ${label}`);
  console.log(out.decision === "block" ? `  agent is stopped and told:\n  "${out.reason}"` : "  agent stops normally");
  if (out.systemMessage) console.log(`  user sees: ${out.systemMessage}`);
}
for (const [label, entries] of Object.entries(turns)) stop(label, entries);

const list = path.join(dir, "weak-points.md");
const write = (row) => writeFileSync(list, `| Id | State | What the receiver meets | Details |\n|---|---|---|---|\n${row}\n`);
write("| W1 | open | The page stays empty after a save. | |");
execFileSync(process.execPath, [path.join(scripts, "weak-points.mjs"), list], { env });
stop("a weak point of the linked list is open (check fires)", []);
write("| W1 | fixed | The page stays empty after a save. | Proof: commit abc1234 |");
stop("the weak point is fixed, with its proof", []);

rmSync(dir, { recursive: true, force: true });
