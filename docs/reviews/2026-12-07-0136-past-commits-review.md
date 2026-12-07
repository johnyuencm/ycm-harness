# Past-commit review 2026-12-07 01:36: `ycm-harness` master

- Base: `8db33cb0af830e6306219cbd00763ea7cdc085cd` (head of the [2026-12-06 17:00 review](2026-12-06-1700-past-commits-review.md))
- Head: `e01c9bee2c2571700b534e251aa4f7377f8561db`
- Range: 5 commits (2 merges, 1 direct commit), 13 files, +337 −7. One pass (under the read budget).
- Verdict: PASS WITH FIXES. Highest severity: LOW. Fix PR #34. No HIGH or MEDIUM finding.
- HTML page: [`2026-12-07-0136-past-commits-review.html`](2026-12-07-0136-past-commits-review.html)

## Method

```mermaid
flowchart LR
  P[Pin range] --> L[Intent ledger: PR 29, PR 32, e01c9bee]
  L --> O[OCR delegate preview + rule]
  O --> C[/code-review medium on PR 29 diff/]
  C --> S[/simplify in throwaway worktree/]
  S --> A[Architecture pass]
  A --> V[Probes, tests, sed mutants]
  V --> F[Fix PR 34 + issue comments + harness 286, 287]
```

- Line-level pass: `/code-review` at medium on `8db33cb0..b7708343` (PR 29). It returned 7 candidates. PR 32 and `e01c9bee` are review records only. I read them by hand. The clone HEAD did not move.
- `/simplify`: single pass without the Agent tool, in a throwaway worktree soft-reset to the base. No applied change. Raw diff not committed. The worktree is removed.
- `/open-code-review:review`: skill not available. `ocr review --audience agent` exit 1: `Error: resolve LLM endpoint: no valid LLM endpoint configured`.
- `ocr delegate preview --from <base> --to <head>`: exit 0, 13 files, 1 reviewable (the 2026-12-06 HTML page), 12 excluded (11 `unsupported_ext`, `tests/public-only/chat-diagram-rule.test.ts` `default_path`). `ocr delegate rule` on the HTML page: exit 0, default rule group only. No finding from it.
- Architecture pass: the mattpocock skill is absent. I used `finish-architecture.md` unattended.
- Independent verifier: no Agent tool. Each kept finding has a reproduction (sed mutant or probe) instead, or is graded PLAUSIBLE.
- `hard-problem-solving`, `llm-wiki`: not used. The repo has no journal fragment convention. This file is the record.

## Intent ledger

| Commit | Claim | Result |
|--------|-------|--------|
| `b7708343` (PR 29) | 3 chat rule files take the private wording (private PR 264); CONTRIBUTING and `docs/reference.md` doc fixes; new public-only guard test | Met. The 3 files are byte-equal to private PR 264 merge `026cc859` and to private master. No private content. The guard covers 5 of 10 rule files (F1, F2). One CONTRIBUTING note is too broad (F3). |
| `236f753a` (PR 32) | Review record of `7ba26de5..8db33cb0` | Met. |
| `ac1a3770`, `3a71710b` | Merges | `--no-ff` merges. No tree change beyond the PRs. |
| `e01c9bee` (direct commit) | Merge run record, journal entry, reviews of PR 29 and 32, doc index | Met. All 6 new `docs/README.md` links resolve. |

## Findings

| ID | Severity | Grade | Question | Finding | Evidence | Outcome |
|----|----------|-------|----------|---------|----------|---------|
| F1 | LOW | CONFIRMED | Weakened proof | `tests/public-only/chat-diagram-rule.test.ts` checks 5 files. 5 more shipped files state the same rule: `claude-CLAUDE.md`, `codex-agents-block.md`, `plugin-pointer.md`, `10-DISPATCH.md`, `commander.mdc`. A regression there passes. | Sed mutants on `claude-CLAUDE.md` and `commander.mdc`: old guard exit 0, new guard exit 1. | Fixed in PR #34 (10 files, plus a check that the list names every shipped file with the rule) |
| F2 | LOW | CONFIRMED | Weakened proof | The guard accepts a negated rule ("Do not use a plain-text box-and-arrow ..."). The private test rejects it. | Sed mutant on `explainer/SKILL.md`: old exit 0, new exit 1. | Fixed in PR #34 |
| F3 | LOW | CONFIRMED | Dependents | CONTRIBUTING says a single-file run uses the `dist/` on disk. Most tests import `src/` through `tsx` and run current code. | Probe: `throw` in `src/cli/install-kit.ts`, no build, `tests/claude-plugin.test.ts` fails with `probe-src-read`. | Fixed in PR #34 |
| F4 | INFO | CONFIRMED | Dependents | The guard test comment says promote never copies `tests/claude-plugin.test.ts` here. The mirror has its own copy, with no chat diagram check. | `ls tests/claude-plugin.test.ts`; `grep Mermaid` finds nothing. | Fixed in PR #34 |
| D1 | LOW | PLAUSIBLE | Dependents (pre-existing) | `run-technical-design-discussion/SKILL.md` writes the HTML decision page "outside the target repository". Commander rule 5 says commit every HTML report into the repo. PR 29 rewrote the paragraph and kept the sentence. The private text is the same. | Read of both rules. | Issue johnyuencm/harness#286 (owner decision; private first) |
| D2 | LOW | PLAUSIBLE | Input (pre-existing) | On Windows, npm runs scripts in `cmd.exe`. The `test` script ends with `if [ -d ... ]`, which `cmd.exe` cannot parse. The public-only tests do not run there. | Read. No Windows host. | Comment on issue #31 (same fix as its option 2) |
| D3 | LOW | CONFIRMED | Dependents (out of range) | The mirror `ycm-harness-work-lite/SKILL.md` has no chat diagram rule. Private has it. The promote backlog has 129 `update` lines. | Diff of private master and mirror head; promote dry run exit 0. | Comment on johnyuencm/harness#269. PR #34 makes the guard fail until the list names that file after the promote. |

REJECTED: none of the 7 `/code-review` candidates. The work-lite candidate became D3 (a promote gap, not a test gap). Boundaries: the new docs name the private repo and its issue numbers. That practice existed before the range (6 hits at the base). No private content, path or email. Not a finding.

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | See ledger. All claims met. F1 to F3 are gaps in the new guard and doc text. |
| 2 | Authority | None. No permission, hook or token change. `.github/workflows/` not touched. |
| 3 | Dependents | F3, F4, D1, D3. The 3 promoted files equal private PR 264. |
| 4 | Weakened proof | F1, F2. Old guard missed 4 of 4 sed mutants. |
| 5 | One-way doors | None. Docs and one test. |
| 6 | Order and repetition | None new. A full promote now needs a guard list update in the same PR (D3). |
| 7 | Boundaries | None. Grep of added lines for home paths, emails, `/tmp`, scratchpad: only rule text that names `/tmp` as a place to avoid. |
| 8 | Input | D2. |
| 9 | Weight added | None. |
| 10 | Worth copying | A mirror guard that also checks its own file list against a search (PR #34). |

## Checks

| Command (worktree) | Exit |
|--------------------|------|
| head: `npm ci` / `npm run typecheck` / `npm test` (453: 450 pass, 3 skip; public-only 8 of 8) / `npm pack --dry-run` / `git diff --check base head` | 0 / 0 / 0 / 0 / 0 |
| fix PR 34: `npm run typecheck` / `npm test` (453: 450 pass, 3 skip; public-only 9 of 9) / `git diff --check` | 0 / 0 / 0 |
| guard at head / 4 sed mutants, old guard / new guard | 0 / 0,0,0,0 / 1,1,1,1 |
| `promote-to-public.mjs --dry-run` (private) against the head worktree | 0 |
| CI on head `e01c9bee` | `test`: success |

## Not checked

- Windows and macOS. This host is Linux. D2 is from reading only.
- The promote backlog content, file by file (D3). The review did not run `--apply`.

## Issues since 2026-12-06

- #30: open, no comment, no change. Still the Top item of the last review.
- #31: open. This review added a comment (D2).
- johnyuencm/harness#281: open, no comment, no change. It still blocks a full promote.
- PR #33 (weekly tidy-up): open, not in range.

## Architecture

Top recommendation: one source for the commander rule text. Rule 6 is hand-copied in about 11 files in each repo. Each rule edit needs 11 edits, 2 guard lists and a promote. Strength: Worth exploring. Not implemented: it is not Strong, it belongs in the private repo first, and it changes install output. Issue johnyuencm/harness#287.

## Next action

Owner: review and merge PR #34. Decide johnyuencm/harness#286. Triage #30, #31, johnyuencm/harness#281 and #287 before the full promote.
