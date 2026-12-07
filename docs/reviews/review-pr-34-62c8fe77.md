---
reviewer: this agent (merge routine, fresh context), which did not write the PR; no subagent tool was available
reviewed_head_sha: 62c8fe774b13c91dc9ca2d27092a226a03a2cd5a
base_main: e01c9bee
verdict: PASS
date: 2026-12-07
---

# Review of PR #34: past-commit findings F1 to F4 (2026-12-07 0136)

- Kind: fix PR into `master` (test guard and one doc line), plus review records. Size: 5 files, +294 -6.
- Verdict: PASS. No HIGH finding.

## Checked
- Head SHA pinned. It is equal to the head on GitHub at the start of the run and just before the merge.
- PR text and both comments read. The diff does what the PR text says. It also adds a pull-tickets run record (`docs/reviews/2026-12-07-pull-tickets-run-b.md`), which the commit names.
- `tests/public-only/chat-diagram-rule.test.ts`: the list now has 11 files. Each file exists. The new test greps `AGENTS.md` and the package `files` paths, and fails on a file that states the rule but is not in the list. It skips outside a git checkout.
- The negation regex flags `do not`, `don't`, `never`, `avoid` and a near `not`. No existing assertion was removed.
- `CONTRIBUTING.md` F3 text matches the probe in the PR text.
- SHAs in the records resolve. The ones that do not resolve here name commits in other repos (CoursesPlanner, SImpleFP, Hermes), as the text says.
- No `/tmp` link, no secret, no conflict marker. This repo lists no generated files.

## Findings
- HIGH: none.
- MEDIUM-1: the three new documents were not in `docs/README.md`, which `AGENTS.md` requires. This run added the links in its record commit. The PR also starts a new `artifacts/` folder, while this mirror keeps records in `docs/reviews/`. Issue #37.
- LOW: the guard message quality (issue #36, already open).

## Not checked
- The pull-tickets run record claims about other repos.
