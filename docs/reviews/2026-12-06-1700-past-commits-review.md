# Past-commit review 2026-12-06 17:00: `ycm-harness` master

- Base: `7ba26de58962d74b8a489aff6bf0cb7f28c22cf2`
- Head: `8db33cb0af830e6306219cbd00763ea7cdc085cd`
- Range: 5 commits (2 merges), 11 files, +124 −11. One pass (under the read budget).
- Verdict: PASS WITH FIXES. Highest severity: MEDIUM (F1). Fix PR #29. No HIGH finding.
- HTML page: [`2026-12-06-1700-past-commits-review.html`](2026-12-06-1700-past-commits-review.html)

## Method

```mermaid
flowchart LR
  P[Pin range] --> L[Intent ledger: PR 26, PR 27]
  L --> O[OCR delegate preview + rule]
  O --> C[/code-review medium on PR 26 diff/]
  C --> S[/simplify in throwaway worktree/]
  S --> A[Architecture pass]
  A --> V[Probes, tests, sed mutants]
  V --> F[Fix PR 29 + issues 30, 31, harness 281]
```

- Line-level pass: `/code-review` at medium on `7ba26de5..a9b041fd` (PR 26). PR 27 is one line in `AGENTS.md`; I read it by hand. `/code-review` checked out `a9b041f` in the clone and set HEAD back to `8db33cb`.
- `/simplify`: single pass without the Agent tool, in a throwaway worktree soft-reset to the base. Raw diff not committed.
- `/open-code-review:review`: skill not available. `ocr review --audience agent` exit 1: `Error: resolve LLM endpoint: no valid LLM endpoint configured`.
- `ocr delegate preview --from <base> --to <head>`: exit 0, 11 files, 3 reviewable (`ci.yml`, `package.json`, `tsconfig.json`), 8 excluded (7 `unsupported_ext`, `tests/strategic-installed.test.ts` `default_path`). `ocr delegate rule` on the 3 files: exit 0. The workflow rules (permissions, pinned actions) give no finding in the range.
- Architecture pass: the mattpocock skill is absent. I used `finish-architecture.md` unattended.
- Independent verifier: no Agent tool. Each kept finding has a reproduction (test, mutant or probe) instead.
- `skills/hard-problem-solving`, `llm-wiki`: not used. The repo has no wiki or journal fragment convention; this file is the record.

## Intent ledger

| Commit | Claim | Result |
|--------|-------|--------|
| `a9b041fd` (PR 26) | First `npm test` after `npm ci` passes; `pretest` builds; no in-test `tsc`; CI drops the build step; `noEmitOnError`; CONTRIBUTING note | Met. `npm test` exit 0 at head. `noEmitOnError` probe: type error gives build exit 1 and empty `dist/`. |
| `299f14ee` (PR 27) | `AGENTS.md` rule 6: plain-text diagrams in chat | Met for `AGENTS.md`. Three sibling rule files still say Mermaid (F1). |
| `18e9b23e`, `4de52c87` | Merges | No tree change beyond the PRs. |
| `8db33cb0` | Merge run records and PR reviews | Met. "AGENTS.md rule 6 now matches the private rule" is true for the new sentence only. |

## Findings

| ID | Severity | Grade | Question | Finding | Evidence | Outcome |
|----|----------|-------|----------|---------|----------|---------|
| F1 | MEDIUM | CONFIRMED | Dependents | After PR 27, `cursor-user-rule.txt`, `explainer/SKILL.md` and `run-technical-design-discussion/SKILL.md` still ask for Mermaid in chat, or for Mermaid "only inside `.md` files". The private guard test cannot reach the mirror (repo-identity block). | New `tests/public-only/chat-diagram-rule.test.ts` fails at head, passes after the fix; 3 of 3 sed mutants killed. | Fixed in PR #29 (targeted promote from private PR 264) |
| F2 | LOW | CONFIRMED | Weight added | CONTRIBUTING Development block builds twice. | `pretest` in `package.json`. | Fixed in PR #29 (closes #28) |
| F3 | LOW | PLAUSIBLE | Input | Single-file example uses `&&`; Windows PowerShell 5.1 rejects it. | Read. | Fixed in PR #29 |
| F4 | LOW | CONFIRMED | Weakened proof | A single-file run of `strategic-installed.test.ts` reads the `dist/` on disk, so it can test old code. With no `dist/` the message is clear (`dist/cli is missing; run npm run build`). `noEmitOnError` leaves no `dist/` after a type error, so an `npm link` CLI fails. | Probe: no `dist/` gives 2 fails with that message; type-error build gives empty `dist/`. | Documented in PR #29 (CONTRIBUTING) |
| F5 | LOW | CONFIRMED | Dependents | `docs/reference.md` says `npm run smoke` is "CLI golden path only"; it is now `npm test`. | `package.json`. | Fixed in PR #29 |
| F6 | LOW | CONFIRMED | Weakened proof | The build runs only through `pretest`; `ignore-scripts` skips it. Pre-existing: `npm test -- <file>` is a shell syntax error (exit 2). | Probe: `npm test --ignore-scripts` prints only `TEST`. `npm test -- tests/doctor.test.ts` exit 2. | Issue #31 (CI workflow change: owner) |
| A1 | MEDIUM | CONFIRMED | Architecture (out of range, pre-existing) | 21 test files never run in mirror `npm test`; 48 of their 90 tests fail. Private fixed its list, but promote blocks `package.json`. | Run of the 21 files at head: exit 1, 41 pass, 48 fail. | Issue #30 (Top recommendation, Strong, too large) |
| A2 | LOW | CONFIRMED | Boundaries (out of range) | A full promote drops the mirror-only `commander:overlay` note from `docs/reference.md`. Private issue 269 item 5 says "promote is safe now". | Promote dry run lists `update docs/reference.md`; diff shows the lost lines. | Issue johnyuencm/harness#281 |

REJECTED: "`npm link` breaks while `npm test` runs" as a defect. PR 26 states that a type error leaves no `dist/` on purpose. The trade-off is now documented (F4). REJECTED: "the canary gives a vague error with no `dist/`". The probe shows a clear message.

## Review questions

| # | Question | Answer |
|---|----------|--------|
| 1 | Intent | See ledger. All claims met; F1 is a sibling gap. |
| 2 | Authority | None. No permission, token or hook scope change. Looked at `ci.yml` (`permissions: contents: read` unchanged). |
| 3 | Dependents | F1, F5, A2. Promote: `package.json`, `CONTRIBUTING.md` blocked (mirror keeps copy); `tsconfig.json` unchanged by promote. |
| 4 | Weakened proof | F4, F6. CI build step removed, but `pretest` keeps it. |
| 5 | One-way doors | None. Docs and scripts only. |
| 6 | Order and repetition | Two `npm test` runs in one checkout race on `dist/`; CONTRIBUTING documents it. |
| 7 | Boundaries | None in range: grep of added lines for home paths, emails, `/tmp`, scratchpad found nothing. A2 out of range. |
| 8 | Input | F3. |
| 9 | Weight added | `smoke` alias duplicates `npm test` (owner decision, private issue 269 item 2). F2. |
| 10 | Worth copying | `tests/public-only/` guards that read the mirror's own files (`mirror-identity.test.ts`). |

## Checks

| Command (worktree) | Exit |
|--------------------|------|
| head: `npm ci` / `npm run typecheck` / `npm test` (453: 450 pass, 3 skip; public-only 7) / `npm pack --dry-run` | 0 / 0 / 0 / 0 |
| fix PR 29: `npm ci` / `npm run typecheck` / `npm test` (453: 450 pass; public-only 8) / `npm pack --dry-run` / `git diff --check` | 0 / 0 / 0 / 0 / 0 |
| `promote-to-public.mjs` dry run, full / `--paths` 3 files | 0 / 0 |
| CI on head | Not run: GitHub Actions does not run on this account (billing). |

## Not checked

- Windows and macOS. This host is Linux. F3 is from reading only.
- The 48 failing unlisted tests: not triaged one by one (issue #30).

## Architecture

Top recommendation: one test list rule for both repos (A1). Strength: Strong. Not implemented: it needs triage of 48 failing tests, or a change to the private promote script. Issue #30. Other candidate: an atomic build (temp dir, then rename) so a failed or parallel build never leaves `dist/` empty. Strength: Worth exploring. It belongs in the private repo; recorded here only.

## Next action

Owner: review and merge PR #29. Triage issues #30, #31 and johnyuencm/harness#281 before the full promote.
