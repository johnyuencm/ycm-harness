import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pluginSkills = path.join(repo, "plugin", "skills");

test("ycm-harness-work-lite ships with procedure and forbid list", async () => {
  const skill = await fs.readFile(
    path.join(pluginSkills, "ycm-harness-work-lite", "SKILL.md"),
    "utf8",
  );
  assert.match(skill, /^---\r?\nname: ycm-harness-work-lite\r?\n/);
  assert.match(skill, /Forbidden/);
  assert.match(skill, /tech_lead/);
  assert.match(skill, /review panel/);
  assert.match(skill, /two-phase/);
  assert.match(skill, /finish-architecture\.md/);
  assert.match(skill, /improve-codebase-architecture/);
  assert.match(skill, /every\** spec-backed candidate/);
  assert.match(skill, /review recommendation/);
  assert.match(skill, /Done bar/);
  assert.doesNotMatch(skill, /phase start validate/);
  assert.doesNotMatch(skill, /ycm-harness ritual record/);
  assert.doesNotMatch(skill, /smoke run --/);
  assert.match(skill, /wiki durable/);
  assert.doesNotMatch(skill, /wiki page upsert/);
});

test("ycm-harness-work-lite finish-architecture triggers external mattpocock skill", async () => {
  const doc = await fs.readFile(
    path.join(pluginSkills, "ycm-harness-work-lite", "finish-architecture.md"),
    "utf8",
  );
  assert.match(doc, /improve-codebase-architecture/);
  assert.match(doc, /Top recommendation/);
  assert.match(doc, /every spec-backed candidate/);
  assert.match(doc, /Goal\/Spec/);
  assert.match(doc, /Do \*\*not\*\* ask/);
  assert.match(doc, /not bundled/);
  assert.match(doc, /Attach the skill/);
  assert.match(doc, /commit and push it with the run/);
  assert.doesNotMatch(doc, /Write the HTML report under `%TEMP%/);
  assert.doesNotMatch(
    doc,
    /Do \*\*not\*\* block completion on the optional grilling loop/,
  );
});

test("plan-and-advance hard-wires handoff to ycm-harness-work-lite", async () => {
  const skill = await fs.readFile(
    path.join(pluginSkills, "plan-and-advance", "SKILL.md"),
    "utf8",
  );
  assert.match(skill, /\/ycm-harness-work-lite/);
  assert.match(
    skill,
    /\*\*`ycm-harness-work-lite`\*\* \(`\/ycm-harness-work-lite`\)/,
  );
  assert.match(
    skill,
    /Handing off to full `\/ycm-harness-work` from this skill/,
  );
  // Must not still instruct a default full-work handoff after Plan.
  assert.doesNotMatch(
    skill,
    /hand off to \*\*`\/ycm-harness-work`\*\* to implement/,
  );
  assert.doesNotMatch(
    skill,
    /Immediately hand off to \*\*`\/ycm-harness-work`\*\*/,
  );
});

test("harness rule documents lite carve-out", async () => {
  const rule = await fs.readFile(
    path.join(repo, "plugin", "rules", "ycm-harness.mdc"),
    "utf8",
  );
  assert.match(rule, /Lite carve-out/);
  assert.match(rule, /ycm-harness-work-lite/);
});

// By default Mermaid makes each diagram id from Date.now(). Two diagrams that render in the same
// millisecond get the same id, and the second one draws into the first with no error.
const MERMAID_INIT = "mermaid.initialize({ startOnLoad: true, deterministicIds: true })";
// A call that starts Mermaid, with its options: initialize(), the old init(), and the same calls through mermaidAPI.
const MERMAID_START = /\bmermaid(?:API|\.mermaidAPI)?\.init(?:ialize)?\(([^)]*)\)/g;

test("each skill that puts Mermaid in an HTML page gives the deterministicIds line and the reason", async () => {
  for (const file of [
    "plugin/skills/explainer/SKILL.md",
    "plugin/skills/run-technical-design-discussion/SKILL.md",
    "plugin/skills/ycm-harness-work-lite/finish-architecture.md",
    "plugin/skills/ycm-harness-work/finish-architecture.md",
  ]) {
    const text = await fs.readFile(path.join(repo, file), "utf8").catch(() => null);
    // Some installs ship without the ycm-harness-work skill.
    if (text === null && file.startsWith("plugin/skills/ycm-harness-work/")) continue;
    assert.ok(text?.includes(MERMAID_INIT), `${file} must give: ${MERMAID_INIT}`);
    assert.match(text ?? "", /same millisecond/, `${file} must say why`);
  }
});

test("every template, skill file or committed HTML page that starts Mermaid sets deterministicIds", async () => {
  let calls = 0;
  // Records (.md) under artifacts/ and docs/ can quote an old call. Only their HTML pages render.
  // A folder that this checkout does not have is skipped.
  for (const [dir, pick] of [["plugin", /./], ["templates", /./], ["artifacts", /\.html?$/i], ["docs", /\.html?$/i]] as const) {
    const names = await fs.readdir(path.join(repo, dir), { recursive: true }).catch(() => [] as string[]);
    for (const name of names.filter((n) => pick.test(n))) {
      const file = path.join(repo, dir, name);
      if (!(await fs.stat(file)).isFile()) continue;
      const text = await fs.readFile(file, "utf8");
      // mermaid.init() is the old name. It calls initialize() with its options, then run().
      // shortcut: the options end at the first ")", so a ")" inside them fails the check; parse the call if one does.
      const starts = [...text.matchAll(MERMAID_START)];
      for (const [call, options] of starts) {
        calls += 1;
        // A comment does not set an option. shortcut: a "//" in a string (a URL) also cuts the options and fails the check.
        assert.match((options ?? "").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""), /deterministicIds:\s*true/, `${dir}/${name}: ${call}`);
      }
      // A page that loads or runs Mermaid with no initialize() call gets the defaults: deterministicIds is false.
      if (/mermaid[\w.@\/-]*\.m?js|mermaid\.run\(/.test(text)) {
        assert.ok(starts.length > 0, `${dir}/${name} loads or runs Mermaid, but has no mermaid.initialize call`);
      }
    }
  }
  // The floor proves that the scan reached the skill files. The three skill calls (explainer,
  // run-technical-design-discussion, work-lite finish-architecture) are the minimum, so keep it at 3.
  assert.ok(calls >= 3, `expected the skill lines, found ${calls} calls`);
});

test("the Mermaid scan finds each way to call initialize (review 2026-12-15 F2)", () => {
  const found = (text: string) => [...text.matchAll(MERMAID_START)].map((match) => match[1]);
  assert.deepEqual(found("mermaid.initialize({a:1})"), ["{a:1}"]);
  assert.deepEqual(found("mermaid.init({a:1})"), ["{a:1}"]);
  assert.deepEqual(found("mermaid.mermaidAPI.initialize({a:1})"), ["{a:1}"]);
  assert.deepEqual(found("mermaidAPI.initialize({a:1})"), ["{a:1}"]);
});

test("work-lite fix-loop: the gate comes before the instruction that sends findings to an implementer (review 2026-12-18 F1)", async () => {
  const skill = await fs.readFile(path.join(pluginSkills, "ycm-harness-work-lite", "SKILL.md"), "utf8");
  const loop = skill.slice(skill.indexOf("### 4. Fix-loop"), skill.indexOf("### 5. Ship"));
  const gate = loop.indexOf("If review has actionable high findings, or the review-commit check fails:");
  const send = loop.indexOf("high and medium, plus any repro script");
  assert.ok(gate >= 0 && send >= 0, "fix-loop gate and send instruction");
  // An ungated send makes a medium-only review dispatch fixes that skip re-verify and the panel restart.
  assert.ok(gate < send, "the send instruction sits under the fix-loop gate");
  // The gate line leads straight into its numbered steps, not into a prose paragraph (review 2026-12-17 F4).
  assert.match(loop, /fails:\n\n1\. /);
});
