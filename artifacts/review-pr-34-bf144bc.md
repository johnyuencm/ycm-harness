---
reviewed_head_sha: bf144bc7fb77ec5dfad6c6209d0b2143f7553383
---

# Review: PR #34 (ycm-harness), head bf144bc

- Seat: tech_lead + project_manager (combined, 2-seat panel, small ticket)
- Base: e01c9bee2c2571700b534e251aa4f7377f8561db
- Diff: `CONTRIBUTING.md`, `tests/public-only/chat-diagram-rule.test.ts` (+31 -4)
- Verdict: **PASS**

No finding is high or medium. The low findings are limits of the new guards. They do not make a test false-green for the 10 current files. They do not block the merge.

## Claim check

| Claim | Result | Evidence |
|-------|--------|----------|
| F1: the list has all 10 chat rule files | TRUE | `git grep -l -E "(cannot\|does not) render Mermaid"` returns the same 10 files (plus the test itself). |
| F1: new test fails when a shipped file states the rule but is not in the list | TRUE | Mutant M3 (rule line added to `plugin/skills/commander/SKILL.md`): new exit 1. |
| F2: negated rule is rejected | TRUE | Mutant M2 (`Do not use a plain-text`): new exit 1. |
| F2: private test has the same check | TRUE | `private_harness/tests/claude-plugin.test.ts:71` has the same regex. |
| F3: only tests that start the built CLI or read `dist/` need a build | TRUE | 19 of 69 test files refer to `dist`. 41 files import `../src` and do not refer to `dist`. Example: `const cli = path.join(repoRoot, "dist", "cli", "index.js")`. |
| F4: mirror `tests/claude-plugin.test.ts` has no chat diagram check | TRUE | `grep -n -i "mermaid\|box-and-arrow" tests/claude-plugin.test.ts`: exit 1 (no match). |
| No existing assertion changed | TRUE | The diff adds list entries and assertions only. No assertion line is removed or loosened. |

## Findings

| ID | Severity | File:line | Issue | Fix |
|----|----------|-----------|-------|-----|
| L1 | low | `tests/public-only/chat-diagram-rule.test.ts:39` | False positive. The regex matches a correct rule sentence: "Chat does not render Mermaid, so use a plain-text box-and-arrow diagram." The `not` in "does not" is a whole word, so the test fails. Line 37 accepts "does not render Mermaid", so a writer can use this wording. No current file has it (baseline exit 0). The test fails loud, not green. The private test has the same regex. | Limit the negation to the verb before "plain-text", or match only "(do not\|never\|avoid) (use\|draw)". Change both repos. |
| L2 | low | `tests/public-only/chat-diagram-rule.test.ts:39` | False negative. "Don't use a plain-text box-and-arrow" passes (probe FN1: new exit 0). The regex does not know `don't`. | Add `don't\|do not` to the word set. |
| L3 | low | `tests/public-only/chat-diagram-rule.test.ts:54` | The completeness test finds a file only by the phrase "(cannot\|does not) render Mermaid". A file can state the chat rule with other words and escape. Example now: `plugin/skills/plan-and-advance/SKILL.md:61` says "plain-text box-and-arrow in a code block, not Mermaid". A negation added there passes (probe FN2: new exit 0). Also, the pathspec covers only `AGENTS.md` and `plugin`. `package.json` `files` also ships `templates`, `.opencode`, `.claude-plugin` and `README.md`. These have no rule text now. | Also grep for "plain-text box-and-arrow", and add the shipped folders to the pathspec. Or record that plan-and-advance is out of scope. |

Out of scope (info only): `plugin/agents/explore-architecture.md:44-46` asks for Mermaid diagrams. The output goes to the parent agent, not to a person in chat. Confirm the target is a `.md` file in a later ticket.

## Evidence

All commands ran in `/home/user/workspace/harness/public-harness/.worktrees/pr34` at HEAD `bf144bc`.

| Command | Exit | Key output |
|---------|------|------------|
| `git rev-parse HEAD` | 0 | `bf144bc7fb77ec5dfad6c6209d0b2143f7553383` |
| `npm ci` | 0 | - |
| `npm run typecheck` | 0 | - |
| `npm test` (pretest builds `dist/`) | 0 | public-only: `# tests 9`, `# pass 9`, `# fail 0` |
| `git grep -l -E "(cannot\|does not) render Mermaid"` | 0 | 10 shipped files + the test file |
| `git grep -l "box-and-arrow"` | 0 | the 10 files + `designing-ux-mechanics/SKILL.md` + `plan-and-advance/SKILL.md` |

Mutants. "old" is the test at `e01c9bee`, copied to an untracked file. "new" is the test at HEAD. Each mutant was reverted with `git checkout -- AGENTS.md plugin`. The copy was deleted. `git status --short` was empty at the end.

| Mutant | old | new |
|--------|-----|-----|
| baseline | 0 | 0 |
| M1 `claude-CLAUDE.md`: `cannot render Mermaid` -> `renders Mermaid` | 0 (missed) | 1 |
| M2 `explainer/SKILL.md`: `Use a plain-text` -> `Do not use a plain-text` | 0 (missed) | 1 |
| M3 `commander/SKILL.md`: add rule line, file not in list | 0 (missed) | 1 |
| M4 `commander.mdc`: `plain-text box-and-arrow` -> `Mermaid` | 0 (missed) | 1 |
| FP1 `AGENTS.md`: add "Chat does not render Mermaid, so use a plain-text box-and-arrow diagram." (correct rule) | 0 | 1 (false positive, L1) |
| FN1 `AGENTS.md`: add "Don't use a plain-text box-and-arrow diagram in chat." | 0 | 0 (missed, L2) |
| FN2 `plan-and-advance/SKILL.md`: add "Never draw a plain-text box-and-arrow diagram." | 0 | 0 (missed, L3) |

The PR body mutant table is reproduced: M1 to M4 match.

Regex probe for line 39 (`node -e`):

```
true  Chat does not render Mermaid, so use a plain-text box-and-arrow diagram.
false The chat cannot render Mermaid, so use a plain-text box-and-arrow diagram.
false Don't use a plain-text box-and-arrow
false Use a plain-text box-and-arrow, not Mermaid
```

Other checks:

- The completeness test skips when the folder is not a git checkout (npm tarball). This is correct.
- When `git grep` finds no match, it exits 1 and `execFileSync` throws. The test then fails. This is correct: no file states the rule.
