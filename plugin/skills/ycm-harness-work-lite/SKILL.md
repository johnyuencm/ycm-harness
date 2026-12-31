---
name: ycm-harness-work-lite
description: >-
  Lightweight implement→verify→review loop for quick tasks without harness
  state, phases, rituals, or issue-tracker mirroring. Requires an llm-wiki run
  record so future agents know what happened. Use when the user invokes
  /ycm-harness-work-lite, ycm-harness-work-lite, or when plan-and-advance
  hands off after a complete Plan. Not for full harness goals.
---

# ycm-harness-work-lite

Standalone work procedure for simple/quick tasks. **No harness CLI state.**

You are the **orchestrator**. Product edits belong to an implementer subagent. You own verify + independent review + ship.

## Prerequisite: mattpocock-skills plugin

The finish-stage architecture pass is **not** bundled. Invoke from **`mattpocock-skills@mattpocock`**:

- `improve-codebase-architecture` + `codebase-design` (via `finish-architecture.md`)

If missing, stop and point the user at `ycm-harness doctor` or the install block in `ycm-harness-design`. Do **not** vendor copies into harness.

Context: `finish-architecture.md` — lite architecture pass (no harness rituals or GitHub mirroring).

## Entry

Enter this skill only when:

1. The user explicitly invokes `/ycm-harness-work-lite` / `ycm-harness-work-lite`, **or**
2. `plan-and-advance` hands off after a complete Plan, **or**
3. `pull-tickets` hands off one claimed ticket at a time after Phase 3 claim.

Do **not** auto-pick lite for arbitrary tasks. `ycm-harness-design` still hands off to full `/ycm-harness-work`.

If scope grows mid-run: **stay in lite**. Tighten verify and review. Do not switch to design/full work mid-flight.

## Forbidden (skill violation)

- `ycm-harness` goals, phases, rituals, artifacts, smoke CLI, review CLI, checkpoints
- Goal worktrees (`.worktrees/<goal>/`). A review seat's throwaway mutation worktree (`.worktrees/mut-*`) is allowed: the seat removes it.
- Issue-tracker (GitHub) ticket mirroring
- Harness ritual wiki (`project-wiki-update`), session nudge, progress/PRD/design docs “for the harness”, user-wiki `--confirm` without approval
- Ralph / ultrawork ritual recording
- Writing product code yourself (orchestrator lane)
- Self-certifying without a fresh-context independent reviewer

## Procedure

```text
dispatch implementer → real verify → two-phase review → fix-loop → commit/push → finish-architecture (implement every spec-backed candidate) → re-verify → commit/push → llm-wiki run record → report
```

### 1. Dispatch implementer

Dispatch **one** implementer subagent (reuse `plugin/agents/implementer.md` when available). A skills-only install (for example Hermes) has no `plugin/agents/` beside this skill: use the role files in the harness plugin checkout. Subagents cannot see your context, so pass the role-file path and a plan file path, not a summary. Give it:

- Goal, and the plan file path
- Explicit acceptance criteria
- Working directory = current workspace (no harness worktree)
- **TDD encouraged** for behavior changes (not mandatory); docs/config/renames may skip
- Commit after every coherent change; leave the tree clean when done

You do **not** implement product code in this skill.

If the implementer dies mid-run (provider rate limit, timeout), read its transcript tail and `git diff` before re-dispatching. Run the tests on the uncommitted diff; brief the next implementer to continue from that diff rather than restart. If the remaining work is only verification, do it yourself, including committing the finished diff by exact paths once its tests pass (committing is shipping, not authoring). For a one-shot, pre-registered run (a backtest that may be run only once), check its output or log rows first so it never runs twice.

Plan-quality check before dispatch: when the deliverable is a formula or score, compute it by hand on the real inputs and print each term's contribution. Synthetic-fixture tests written from the same plan inherit the plan's bug; a real-data printout is the cheapest place to catch it.

### 2. Verify

Run the project’s real test / lint / build bar in the **current workspace** via plain shell (not `ycm-harness smoke run`).

- Prefer a scoped command when the affected surface is clear
- If unsure, run the full project verify bar
- Failures → fix via implementer, then re-verify

### 3. Independent review

Cost-efficient **two-phase panel**, each bound to `plugin/agents/<role>.md`.
Do not dispatch `spec_reviewer` or `uiux` (retired). Ignore a retired-seat
artifact if one appears.

Happy path is **3** agent calls; worst case one pass is **7**. Stop early.

**Phase 1:** dispatch `tech_lead` and `project_manager` in parallel. They
debate at most 3 rounds. Settled when both PASS with no unresolved high.
Medium-only disagreements do not block settlement. Do not start round N+1
until both round-N artifacts exist. If phase 1 fails, do **not** run
`user_advocate`.

**Phase 2:** dispatch `user_advocate` last, only after phase 1 settled.
They own job-to-be-done, live operator value, and Shneiderman / usability.
Give them the worktree, diff, and phase-1 artifact paths.

- No reviewer may be the implementer / author. Never self-score.
- Full findings live in `artifacts/review-<role>-<ticket-or-slug>.md`.
  Subagent returns ≤15 lines + path.
- Do not run `ycm-harness review *` (deprecated exit-2 alias). Do not write
  `review-combined.json` or any harness review evidence file. Do not dispatch
  `combined_reviewer` (retired).
- Lite close-out is plain-shell verify (this skill forbids harness tickets).
  Full-harness close-out elsewhere is `ticket submit` + `verify run` with
  distinct implementer vs verifier run IDs.

**Review-commit check (every round).** The seats share one checkout. A seat can
commit a change that another seat left in the tree (harness#231). Check each
round:

- **Pin the head.** Before phase 1, make sure the tree is clean. Note the
  reviewed head SHA: `git rev-parse HEAD`. It has 40 hex characters. Use this
  SHA for the whole panel. Give it to each seat: the seat needs it for its
  throwaway worktree. Make no commit and no edit of your own until the panel
  ends. The check cannot tell you from a seat: your commit or edit fails the
  round too. Only a change of the weak-point list in `docs/reviews/` or
  `artifacts/reviews/` is permitted: that is a review path.
- **Run it.** After the seats of a round return (each phase-1 round, and phase
  2), run
  `node <this skill dir>/review-commit-check.mjs --base <reviewed head SHA>`.
  Pass the full SHA. A branch name, `HEAD` or a short SHA exits 2, because a
  moving ref hides every bad commit.
- **Seats in their own worktrees.** A seat that works in its own worktree on its
  own branch makes commits that the shared checkout does not show. Each such seat
  ends its final report with one line:
  `worktree: <path>, branch: <name>, head: <sha>`. Run the check for each seat
  worktree, with the reported path:
  `node <this skill dir>/review-commit-check.mjs --base <reviewed head SHA> --repo <seat worktree path>`.
  A seat that pushed its branch from another machine has no path here: fetch the
  branch, then add `--head <fetched branch>` instead of `--repo`. After the check
  passes, take only the review file from the reported head:
  `git checkout <head> -- <review file>`.
- **What it reads.** The script reports the paths of each commit after the
  reviewed head. A rename counts both names. By hand,
  `git show --stat --no-renames <sha>` shows the same paths. The script also
  reads tracked files with an uncommitted change. Every path must be a review
  path: `artifacts/review-*.md`, `artifacts/reviews/**` or `docs/reviews/**`. A
  review path must stay a plain file (mode 100644): a symlink, an executable
  file or a submodule fails. A merge commit fails too. So does a rewritten
  history: the reviewed head must stay an ancestor of HEAD.
- **Read the result.** Exit 0: the round stands. Any other exit: the round
  FAILS. Do not count its PASS verdicts. The failure is an actionable high
  finding: run the fix-loop in step 4. An exit 0 with `checked 0 commits` read
  no seat commit: a seat that worked in its own worktree needs `--repo`, so run
  the check again with that path.

### 4. Fix-loop

Reviewers are read-only, so their reports often end with "blocked: I may not edit" or ask for an override. That is the normal handback, not a user decision.

If review has actionable high findings, or the review-commit check fails:

1. Dispatch one implementer to fix. Send it every finding (high and medium, plus any repro script the reviewer left), and require the repro to print FIXED and a matching test per finding. After a failed check, it runs the commands
   under "Fix, in this order" in the failure output, then makes a new commit.
2. Re-verify
3. Restart the two-phase panel (phase 1 first; `user_advocate` last)

Max **3** rounds. If still failing: report blocked with remaining findings — **still under lite** (do not escalate skills).

### 5. Ship

- Working tree clean
- Commit and push per environment rules
- Shared repo with concurrent lanes (other sessions' uncommitted files or unpushed commits in the same checkout): never rebase, stash, pull or reset that tree. Where the repo allows a direct push to its default branch `<default>`, publish only your commits from a detached scratch worktree (`git worktree add --detach <scratch> origin/<default>`, `git cherry-pick <your shas>`, focused tests there, push `HEAD:<default>`, remove the worktree). Otherwise push a branch from that worktree and open a pull request. A cherry-pick that comes up empty means another lane already published that change: `git cherry-pick --skip` and continue. Re-fetch right before the push; lanes rebase and push minutes apart. Repo-specific push guards and env vars live in the domain skill.
- A change that needs a service restart is not live until restarted: verify it first on a second instance of the server on another port, then restart (approval-gated restarts wait for the user), then re-check the production URL.

### 6. Architecture pass

Run **`finish-architecture.md`** (`improve-codebase-architecture` from mattpocock-skills). Scope to this run's diff; write/open the HTML report. Then implement **every** spec-backed candidate in the report (Strong or Worth exploring, serving this run's Goal/Spec) via one implementer — do **not** ask which to explore, do **not** wait on the grilling loop. Every other candidate (Speculative-only, or outside the Goal/Spec) stays a review recommendation named under **Leftovers**, pending a ticket or owner decision. Re-verify, commit/push, and carry implemented candidates plus the **Top recommendation** into the report below.

### 7. llm-wiki run record

**Required.** Invoke **`$llm-wiki`** and file a durable run record so future agents know what happened on this task. Chat history does not compound; the wiki does.

Minimum page content:

- **Goal** — one-line task summary
- **Shipped** — what changed (modules/files, commit SHAs or branch if relevant)
- **Verify** — command(s) run + pass/fail
- **Review** — PASS/FAIL; actionable findings fixed or explicitly deferred
- **Architecture** — implemented candidates + Top recommendation from step 6; name skipped leftovers
- **Leftovers** — blockers, follow-ups, or “none”. With a weak-point list, these are its `later` rows

**Harness project** (`.ycm-harness/wiki/`):

1. `ycm-harness wiki durable --id work-lite-YYYY-MM-DD-<short-slug> --title "<goal>" --trigger <decision|root-cause> --body-file <path>`
2. Append a parseable entry to `log.md` (see `$llm-wiki` ingest format)
3. Do not run deprecated wiki init/upsert aliases (exit-2)

**Standalone / non-harness workspace:** follow `$llm-wiki` standalone backend (`WIKI.md` layout); same minimum content.

Do **not** skip because the task was “small”. Do **not** run `session nudge` or record harness rituals — only this run record.

### 8. Report

Short user report: what shipped, verify command + result, review PASS/FAIL, architecture candidates **implemented** plus **Top recommendation**, **wiki page id/path**, leftovers if any

Write it in ASD-STE100 Simplified Technical English. If the run changed structure or flow, add one plain-text box-and-arrow diagram of the change in a code block. The chat cannot render Mermaid. Use Mermaid only inside HTML pages or `.md` files.

## Done bar

Claim done only when **all** hold:

- [ ] Implementer finished; orchestrator did not author product code
- [ ] Real verify command(s) passed (evidence: command + exit)
- [ ] Fresh review panel returned PASS (or only deferred low noise explicitly named)
- [ ] `review-commit-check.mjs` exited 0 after the final panel run
- [ ] Weak-point list, when `plan-and-advance` made one: each fault that this run found is a row, each row is `fixed` or `later` with its parts, and the list is closed
- [ ] Git working tree clean; commits pushed when the environment expects push
- [ ] **`finish-architecture.md`** ran: HTML report path noted; **every** spec-backed candidate implemented (or named leftover); review recommendations under Leftovers; re-verify passed; Top recommendation in user report
- [ ] **`$llm-wiki` run record** upserted (page id + log entry); path noted in user report
- [ ] No harness state / rituals / issue-tracker side effects beyond the required wiki run record
