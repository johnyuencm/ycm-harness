import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Mirror-side guard for the chat diagram rule.
 *
 * AGENTS.md rule 6 says: chat replies use a plain-text box-and-arrow diagram,
 * because the chat cannot render Mermaid. Every chat-facing rule file in this
 * mirror must say the same. The private repo checks this rule in its own
 * tests/claude-plugin.test.ts. Promote blocks that file (repo-identity), so the
 * mirror keeps its own tests/claude-plugin.test.ts, which has no chat diagram
 * check. This file keeps the rule in the mirror.
 */
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const CHAT_RULE_FILES = [
  "AGENTS.md",
  "plugin/commander-system/entry/claude-CLAUDE.md",
  "plugin/commander-system/entry/codex-agents-block.md",
  "plugin/commander-system/entry/cursor-user-rule.txt",
  "plugin/commander-system/entry/plugin-pointer.md",
  "plugin/commander-system/system/10-DISPATCH.md",
  "plugin/rules/commander.mdc",
  "plugin/skills/explainer/SKILL.md",
  "plugin/skills/plan-and-advance/SKILL.md",
  "plugin/skills/run-technical-design-discussion/SKILL.md",
  "plugin/skills/ycm-harness-work-lite/SKILL.md",
  "plugin/scripts/ste-reminder-hook.mjs",
];

test("every chat-facing rule asks for plain-text diagrams in chat", async () => {
  for (const file of CHAT_RULE_FILES) {
    const text = await fs.readFile(path.join(repo, file), "utf8");
    assert.match(text, /plain-text box-and-arrow/i, file);
    // plan-and-advance states the rule in a Plan template field: "plain-text box-and-arrow ..., not Mermaid".
    const noMermaid =
      file === "plugin/skills/plan-and-advance/SKILL.md"
        ? /plain-text box-and-arrow[^.;\n]*\bnot Mermaid\b/
        : /(?:cannot|does not) render Mermaid/;
    assert.match(text, noMermaid, file);
    // A sentence that forbids plain-text diagrams turns the rule around.
    // Flag "do not", "don't", "never" or "avoid" before the phrase with no . ; : or line break between,
    // or a "not" at most two words before it. "does not render Mermaid, so use a plain-text ..." passes.
    // shortcut: a comma splice ("Do not use Mermaid, use a plain-text ...") fails too; write two sentences.
    assert.doesNotMatch(
      text,
      /\b(?:(?:do not|don['\u2019]t|never|avoid)\b[^.;:\n]*|not\s+(?:\w+\s+){0,2})plain-text box-and-arrow/i,
      file,
    );
    // Old wording: Mermaid for chat diagrams, or Mermaid only in .md files (HTML pages were left out).
    assert.doesNotMatch(text, /Mermaid diagram|as Mermaid diagrams|only inside `\.md` files/i, file);
  }
});

test("the guard list names every shipped file that states the chat diagram rule", async (t) => {
  try {
    execFileSync("git", ["rev-parse", "--git-dir"], { cwd: repo, stdio: "ignore" });
  } catch {
    t.skip("not a git checkout");
    return;
  }
  // Search AGENTS.md and every path that package.json ships ("files").
  const { files } = JSON.parse(await fs.readFile(path.join(repo, "package.json"), "utf8"));
  const out = execFileSync(
    "git",
    ["grep", "-l", "-i", "-E", "(cannot|does not) render Mermaid|plain-text box-and-arrow", "--", "AGENTS.md", ...files],
    { cwd: repo, encoding: "utf8" },
  );
  const found = out.split("\n").filter(Boolean);
  for (const file of found) {
    assert.ok(CHAT_RULE_FILES.includes(file), `${file} states the rule but is not in CHAT_RULE_FILES`);
  }
});
