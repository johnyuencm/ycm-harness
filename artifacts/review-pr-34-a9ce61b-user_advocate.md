---
reviewed_head_sha: a9ce61bc3abad5883044c8758905a281f9347ca4
---

# Review: PR 34 at a9ce61b (user_advocate seat)

- Seat: user_advocate (last seat, 2-seat panel).
- PR: https://github.com/johnyuencm/ycm-harness/pull/34
- Range: `bf144bc..a9ce61b` (fix round), with context `e01c9bee..a9ce61b`.
- Verdict: **PASS**. All findings are low. No finding blocks the merge.

## Users

```
end user ---> plugin rule text (11 files) ---> agent reply ---> plain-text diagram in chat
contributor ---> edits rule file ---> tests/public-only/chat-diagram-rule.test.ts ---> pass | fail message
```

## Findings

| ID | Severity | File:line | Issue | Fix |
|----|----------|-----------|-------|-----|
| U1 | low | `tests/public-only/chat-diagram-rule.test.ts:37,43,48,54` | The four assertions use only the file path as message. A failure shows the file path, the full file text and `operator: 'match'`. It does not say which rule failed or what to write. The contributor must open the test at the stack line (for example `:43:12`) to learn the cause. | Give each assertion a message with the file and the cause, for example "`<file>`: missing 'cannot render Mermaid'". |
| U2 | low | `tests/public-only/chat-diagram-rule.test.ts:50` | The negation regex gives a false failure on two realistic, correct edits: "Do not forget a plain-text box-and-arrow diagram ..." and "If you do not need HTML, use a plain-text box-and-arrow ...". The shortcut comment names only the comma splice. | Extend the shortcut comment to say that any "do not / never" clause before the phrase in the same sentence fails. Or narrow the regex to "do not use" / "never use". |
| U3 | low | `tests/public-only/chat-diagram-rule.test.ts:41` | The plan-and-advance branch accepts only ", not Mermaid" after the phrase. "— never Mermaid" or "; not Mermaid" fails, with the same bare file message (see U1). | Name the exact required text in the assertion message for this file. |
| U4 | info | `tests/public-only/chat-diagram-rule.test.ts:37,54` | `can't render Mermaid` and `plain text box-and-arrow` (no hyphen) fail. This is correct strictness: the rule wording is fixed. A clear message (U1) would make it cheap to fix. | None beyond U1. |

## Evidence

### Checks at head

- `npm run typecheck`: exit 0.
- `npm test`: exit 0. Main suite 453 tests, 450 pass, 0 fail, 3 skipped. Public-only 9 tests, 9 pass.
- Worktree clean after probes (`git diff --stat` empty). Untracked items: `artifacts/` and `docs/reviews/2026-12-07-pull-tickets-run-b.md` (not made by this seat).

### Rewording probes (one edit, run the test file, revert with `git checkout`)

Base line: `plugin/skills/explainer/SKILL.md:38`.

| Edit | Exit | Correct? |
|------|------|----------|
| "Chat cannot render Mermaid. Use a plain-text box-and-arrow diagram in a code block instead." | 0 | yes |
| "Chat cannot render Mermaid, so always use a plain-text box-and-arrow diagram ..." | 0 | yes |
| "Use a plain-text box-and-arrow diagram, not Mermaid, in a code block ..." | 0 | yes |
| "If the user does not ask for HTML, use a plain-text box-and-arrow ..." | 0 | yes |
| "Do not use a plain-text box-and-arrow diagram." | 1 | yes (real negation) |
| "Do not forget a plain-text box-and-arrow diagram ..." | 1 | no, false failure (U2) |
| "In chat, never use Mermaid, use a plain-text box-and-arrow ..." | 1 | known limit (comma splice) |
| "Chat can't render Mermaid." | 1 | strict, accepted (U4) |
| "plain text box-and-arrow" (no hyphen) | 1 | strict, accepted (U4) |
| plan-and-advance: "in a code block; not Mermaid;" | 1 | strict (U3) |
| plan-and-advance: "— never Mermaid;" | 1 | strict (U3) |

Failure output sample: `error: 'plugin/skills/explainer/SKILL.md'`, `operator: 'match'`, `stack: ... chat-diagram-rule.test.ts:43:12`. The `location:` field shows `:1:785` (tsx source map). Only the stack line is useful.

### Live end-user check

`echo '{}' | node plugin/scripts/ste-reminder-hook.mjs` prints: "In chat, show structure or flow as a plain-text box-and-arrow diagram in a code block; chat does not render Mermaid. Use Mermaid only in .md or HTML files." The end user gets the correct rule.

### CONTRIBUTING.md build note (`CONTRIBUTING.md:31`)

- Accurate. `tests/claude-plugin.test.ts` imports `src/` through `tsx`. Nine test files refer to `dist/` (for example `tests/plugin-hook.test.ts`, `tests/lean-install.test.ts`).
- Clear. The bullet before it still says "run `npm run build` first", so the safe path stays the default. The note does not name the `dist/` tests. That is acceptable.

### Shortcut comment (`tests/public-only/chat-diagram-rule.test.ts:45-47`)

- Clear and in the house `shortcut:` form. It gives the fix ("write two sentences").
- It names only the comma splice. The wider class is in U2.

### Technical sanity check of `bf144bc..a9ce61b`

- Negation regex: `\bnot` does not match inside `cannot` (no word boundary). So "Chat cannot render Mermaid. Use a plain-text ..." passes. `[^.;:\n]*` stops at sentence ends and at the JS string break in `ste-reminder-hook.mjs`. Correct.
- PR body mutant "Use a plain-text" -> "Do not use a plain-text" still fails (probe exit 1).
- No weakened assertion. Line 37 adds `/i`: it accepts case variants only. Line 43 adds a new branch for a new file. Line 69 adds `-i` and a second pattern, and searches every `package.json` "files" path: the list check is stronger.
- `git grep` on untracked `dist` matches nothing. AGENTS.md always matches, so `git grep` never exits 1 here.

## Interaction design (contributor surface: test failure text)

- Consistency: one message style for all four assertions. PASS.
- Shortcuts: one-file run command is in CONTRIBUTING.md. PASS.
- Informative feedback: file name only (U1). PARTIAL.
- Closure: pass or fail is clear. PASS.
- Simple error handling: the cause is in the source comments, not in the output (U1). PARTIAL.
- Easy reversal: edits are plain text. PASS.
- Locus of control: the contributor can reword freely within the stated limits (U2). PASS.
- Short-term memory load: the contributor must map a stack line to a regex (U1). PARTIAL.
- Accessibility: TTY text, no color-only cue. PASS.
- App UI mechanics (item 7): not applicable. No web or mobile screen changed.
