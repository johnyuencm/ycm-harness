#!/usr/bin/env node
// UserPromptSubmit hook for Claude Code/Codex and PreInvocation hook for Antigravity.
// Rules loaded once at session start fade over a long session; this repeats the
// output-style rule on every user turn. Claude/Codex add plain stdout to model context;
// Antigravity expects PreInvocation JSON with injectSteps (only on invocationNum <= 1).
// Keep it short: it costs tokens on every turn.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const STE_REMINDER =
  "ASD-STE100 ACTIVE (about 80% strict). Apply to this reply, every reply: " +
  "one idea per sentence; procedural sentences max 20 words, descriptive max 25; " +
  "active voice; imperative for instructions; simple present tense; " +
  "same word for the same thing; noun clusters max 3 words; " +
  "approved simple words (use, start, before, about, make sure, to). " +
  "Keep code, commands, paths and quoted errors exact. " +
  "In chat, show structure or flow as a plain-text box-and-arrow diagram in a code block; " +
  "chat does not render Mermaid. Use Mermaid only in .md or HTML files.";

function parseStdin() {
  try {
    const raw = readFileSync(0, "utf8").trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isAntigravityPreInvocation(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  return (
    payload.hookEventName === "PreInvocation" &&
    (typeof payload.invocationNum === "number" ||
      typeof payload.conversationId === "string" ||
      Array.isArray(payload.workspacePaths))
  );
}

const isDirectRun =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const payload = parseStdin();
  if (isAntigravityPreInvocation(payload)) {
    if (typeof payload.invocationNum === "number" && payload.invocationNum > 1) {
      process.stdout.write("{}\n");
    } else {
      process.stdout.write(
        JSON.stringify({
          injectSteps: [{ systemMessage: { systemMessage: STE_REMINDER } }],
        }) + "\n",
      );
    }
  } else {
    process.stdout.write(STE_REMINDER + "\n");
  }
}
