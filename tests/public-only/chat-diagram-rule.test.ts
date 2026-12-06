import { test } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Mirror-side guard for the chat diagram rule.
 *
 * AGENTS.md rule 6 says: chat replies use a plain-text box-and-arrow diagram,
 * because the chat cannot render Mermaid. Every chat-facing rule file in this
 * mirror must say the same. The private repo has the same check in
 * tests/claude-plugin.test.ts, but promote never copies that test here
 * (repo-identity block), so this file keeps the rule in the mirror.
 */
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const CHAT_RULE_FILES = [
  "AGENTS.md",
  "plugin/commander-system/entry/cursor-user-rule.txt",
  "plugin/skills/explainer/SKILL.md",
  "plugin/skills/run-technical-design-discussion/SKILL.md",
  "plugin/scripts/ste-reminder-hook.mjs",
];

test("every chat-facing rule asks for plain-text diagrams in chat", async () => {
  for (const file of CHAT_RULE_FILES) {
    const text = await fs.readFile(path.join(repo, file), "utf8");
    assert.match(text, /plain-text box-and-arrow/, file);
    assert.match(text, /(?:cannot|does not) render Mermaid/, file);
    // Old wording: Mermaid for chat diagrams, or Mermaid only in .md files (HTML pages were left out).
    assert.doesNotMatch(text, /Mermaid diagram|as Mermaid diagrams|only inside `\.md` files/i, file);
  }
});
