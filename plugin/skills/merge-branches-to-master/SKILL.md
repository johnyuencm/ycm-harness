---
name: merge-branches-to-master
description: Use when a user asks to merge, consolidate, reconcile, or keep merging multiple local or remote Git branches or pull requests into master, especially when branches diverge, worktrees are dirty, conflicts may combine newer behavior, branch ancestry is unclear, or a merge may silently regress architectural contracts (docs/code drift, reintroducing removed dependencies, dropping install/resolve paths). For a pull request, it requires an independent review of the pinned head before the merge.
---

# Merge Branches to Master

## Core principle

Merge intent and ancestry, not timestamps. Preserve every uncommitted change, integrate each unique commit once, and prove every requested tip is reachable from `master`.

**Merging green is not enough.** A conflict-free merge can still corrupt architecture: reintroducing intentionally removed dependencies, dropping resolve/audit/sync machinery, or leaving docs that contradict install behavior. Spot that corruption **before and after** integration, and fix it in the same merge session unless the user forbids follow-up commits.

**Never merge an unreviewed pull request.** When a tip is a pull request, run the [pull request review gate](#pull-request-review-gate) before you integrate it.

**No named tips means every branch.** When the user names no tips, the scope is every local and remote branch that is not in `master`, not only the open pull requests. A branch without a pull request gets a full `review-past-commits` run before the merge (see [Branch review gate](#branch-review-gate)). Skip a branch only with a recorded reason (see [Scope](#scope)).

**The run ends after publish and cleanup.** After the completion gate, promote the merged work to the public mirror when the repository has one, and remove the clean worktrees of merged branches (see [Publish and clean up](#publish-and-clean-up)).

## Workflow

1. Read repository instructions and identify its verification commands and commit-message rules.
2. Refresh refs with `git fetch --all --prune`, unless offline or the user limited work to local refs.
3. Capture evidence before mutation:

   ```powershell
   git status --short --branch
   git worktree list --porcelain
   git branch --all --verbose --no-abbrev
   git log --graph --decorate --oneline --all -n 100
   ```

4. Run `git status --short --branch` inside every registered worktree. Never stash, reset, clean, delete, or checkout over existing dirt. If a worktree's registered branch disagrees with its own status, treat its Git metadata as corrupt and do not operate from it.
5. Build an ancestry map with `git merge-base --is-ancestor`. Skip redundant ancestor merges; record why they are already included. Separate committed branch history from uncommitted worktree changes. Build the tip list with the [Scope](#scope) rules: without named tips, it holds every unmerged branch and every open pull request.
6. Classify dirty changes with diffs:
   - coherent newer work: preserve it; replay the exact change on the integration branch only when the request includes latest work or verification proves it is required;
   - stale or regressive work: preserve it in place and exclude it;
   - uncertain ownership: preserve and report it, never silently commit it.
7. Predict each unique merge with `git merge-tree` and compare both sides from their merge base. For overlapping functions, inspect callers, tests, blame, and commit intent. Combine valid contracts; never choose `ours` or `theirs` wholesale merely because one commit is newer.
8. **Review gates.** Run the [pull request review gate](#pull-request-review-gate) for every pull request, and the [branch review gate](#branch-review-gate) for every branch without one. Do not integrate a tip until its gate passes.
9. **Pre-merge contract audit** (required — see below). Record the intended contracts you must preserve.
10. Integrate in a clean temporary worktree when `master` is dirty or risk is broad. Otherwise merge directly on `master`. Merge the most comprehensive descendant first, then remaining independent feature branches, then documentation/configuration branches.
11. Use explicit merge commits when preserving branch provenance matters. Follow the repository's commit protocol. Push `master` after the completion gate passes. When branch protection refuses a direct push, open a pull request for the merge instead; the run continues when that pull request merges. Do not delete branches unless the user asks.
12. Resolve and verify iteratively. Do not hide failures by increasing timeouts. If the active environment causes locks or contention, verify the exact commit in a clean detached worktree and report the environment distinction.
13. **Post-merge corruption audit** (required — see below). If corruption is found, fix it with follow-up commit(s) on the integration tip **before** claiming the merge done. Do not leave docs/code split-brain for a later cleanup.

## Scope

When the user names tips, the scope is those tips. Otherwise list the candidates:

```powershell
git branch --all --no-merged master
gh pr list --state open --base master --limit 200
```

Leave out branches that automation builds from `master` (for example `release`, `gh-pages`, deploy branches). Then put each candidate in one class:

| Class | Test | Action |
|-------|------|--------|
| Contained | For each file that the tip changes from its merge base (`git diff --name-only --no-renames $(git merge-base master <tip>) <tip>`, so a rename lists both paths), the file is byte-equal in `master`: `git diff --quiet master <tip> -- <files>` exits 0. Do not use `git cherry` alone: it skips merge commits and reverted picks. | Branch review gate, then merge it, so that ancestry shows it. The tree does not change. Record the evidence. |
| Superseded | A merged change replaces it (for example a closed pull request whose work landed in a later one), or the contract audit marks it regressing | Branch review gate. Do not merge without the user's go. Give the user the review verdict and the replacing commit or pull request. Open an issue in this repository for any unique work that is still wanted. |
| Records | Only adds review, report or run-record files that `master` does not have | Branch review gate, then merge. |
| Work | Code, skills, docs, tests, CI or configuration | Branch review gate, contract audit, then merge. |

A branch that you cannot classify from the evidence is a question for the user. Ask, and do not merge it.

## Branch review gate

Apply this gate to every branch in scope that has no open pull request, also a branch whose pull request closed without a merge. A quick local read is not enough.

1. Pin the range: `<base> = git merge-base master <tip>` and the full tip id.
2. Invoke `review-past-commits` over `<base>..<tip>` and follow it fully: intent ledger, the review questions, the project's checks, the second independent reviewer, and the committed report. Several branches can share one run and one report, but each branch keeps its own range, its own findings and its own verdict.
3. Merge only when the branch's verdict has no unresolved CRITICAL or HIGH finding and the tip is still the reviewed id. Open an issue for each MEDIUM or LOW finding that you do not fix.
   - A CRITICAL or HIGH finding: fix it with a new commit on the branch when you may push it, then run this gate again on the new tip. The second reviewer of that run must not be the author of the fix commits. Otherwise do not merge, open an issue, and report the branch as waiting on the user.
   - A contained branch: note the `master` id before the merge, merge with `--no-ff`, then `git diff --quiet <master id before> HEAD` must exit 0. If the tree changed, undo the merge and treat the branch as work.
4. Name the report path and the reviewed tip id in the run record and in the merge commit message.

## Pull request review gate

Apply this gate to every tip that is a pull request, or that has an open pull request against `master`. A local review is not enough when a pull request exists.

1. Pin the reviewed state. Record the head SHA, the base branch, and the merge base:

   ```powershell
   gh pr view <pr> --json number,title,author,headRefName,headRefOid,baseRefName,isDraft,mergeable,reviewDecision,body,closingIssuesReferences
   gh pr diff <pr>
   gh pr checks <pr>
   git fetch origin pull/<pr>/head
   git merge-base origin/<base> <head-sha>
   ```

2. Read the intent. Read the pull request body, the linked issues, and the existing review comments. Unresolved comments from people are findings.
3. Stop when the pull request is a draft or targets a different base. Report the state and ask the user. When it shows `mergeable: CONFLICTING`, resolve the conflict with the workflow above, and include the resolution in the reviewed diff.
4. Run an independent review of the pinned diff. The reviewer must not be the author of the pull request or of its fix commits.
   - In ycm-harness, use the two-phase panel. Dispatch `tech_lead` and `project_manager` in parallel. They debate at most 3 rounds. Then dispatch `user_advocate` last.
   - In other hosts, use the host's independent review seats or a fresh-context reviewer subagent. Give each reviewer the pinned SHA, the diff, and the intent from step 2.
   - Cover correctness, tests, security, the contract audit below, and every acceptance criterion in the linked issues.
5. Write the full review to the repository's review location (for example `artifacts/` or `docs/reviews/`). Name it `review-pr-<number>-<short-sha>.md`. Commit it with the merge work.
6. Post a short summary on the pull request with `gh pr review <pr> --comment --body-file <file>`. Give the verdict, the high findings, and the committed review path. Use `--request-changes` when the verdict is FAIL and you are not the author.
7. Fix high findings before the merge. Fix them on the pull request branch when you are allowed to push it. Otherwise report them and stop. After any new commit, pin the new head SHA and review the new diff again.
8. Require all of these before the merge:
   - the review verdict is PASS with no unresolved high finding;
   - every required check in `gh pr checks <pr>` passes;
   - no unresolved change request from a person remains;
   - the head SHA is still the reviewed SHA.
9. Merge only the reviewed SHA. Use `gh pr merge <pr> --merge --match-head-commit <reviewed-sha>`, or merge `<reviewed-sha>` locally with the workflow above. Use `--squash` or `--rebase` only when the repository rules or the user ask for it. Do not use `--admin` to bypass branch protection. Do not delete the branch unless the user asks.

A merge without a committed review file and a pinned SHA is not complete.

## Pre-merge contract audit

Before integrating tips that touch packaging, install/sync, dependency vendoring, plugin/skill trees, marketplace wiring, or public CLI surfaces:

1. Discover **canonical contracts** from this repository — README, ADRs, lessons, design docs, and the newest intentional “un-vendor / externalize / slim install” commits — not from whichever tip has the largest diff.
2. Diff each tip against `master` for contract-sensitive paths (adapt to the repo): install/sync/doctor/CLI entrypoints, packaged skill or plugin trees, `vendor/` (or equivalent), marketplace manifests, and docs that describe how dependencies are obtained.
3. Classify each tip’s delta as:
   - **contract-preserving** — keeps the declared ownership model (what the repo owns vs what the environment owns); only adds first-party assets that belong here;
   - **contract-regressing** — re-adds trees a prior commit intentionally removed; expands install lists with formerly external dependencies; deletes resolve/audit/prune/sync helpers; prefers in-repo copies over the documented external source;
   - **orthogonal** — unrelated features/runtime that do not change ownership of dependencies.
4. When merge-tree predicts conflicts on install or packaging files: **never take a regressing side wholesale** because it is “newer” or “more files.” Combine: keep the last good ownership/resolve/prune/audit/sync contract, then layer orthogonal fixes from the other parent.

Ask of every packaging overlap: *After this merge, do docs, install behavior, and on-disk trees still agree on who owns each dependency?*

## Post-merge corruption audit

Run after all requested tips are ancestors of the integration tip (and again after any conflict-resolution commits):

```powershell
# 1) Ancestry + hygiene
git diff --check HEAD
git ls-files -u
git branch --all --no-merged master
git status --short --branch
```

Then, adapted to the repo:

1. **Doc/code agreement** — search docs and install code for “external,” “not vendored,” “bundled,” “marketplace,” “resolve.” Fail if they disagree about the same dependency.
2. **Reintroduction smoke** — fail if paths a prior intentional commit deleted (vendor trees, forked skill/plugin bodies, etc.) are back without a new explicit decision.
3. **Resolve/audit surface** — if the contract requires resolve/prune/doctor/sync against an external install, confirm those entrypoints still exist and are wired; fail if they were dropped while docs still describe them.
4. **Client/plugin fallbacks** — fail if loaders prefer in-repo copies of dependencies the contract says must come from the user/environment/marketplace.
5. **Focused tests** — run install/resolve/packaging tests that cover the overlapped contracts, not only the default suite.

If any signal fires:

1. Trace which merge parent introduced it (`git log -S`, blame, merge-tree on that path).
2. Restore the **last good contract tip** while keeping orthogonal fixes from the other parent.
3. Delete reintroduced trees; fix contradictory docs; remove regressive fallbacks.
4. Commit the repair on the integration branch; re-run this audit.
5. Report corruption and repair SHAs — do not hide a “clean merge” that left split-brain.

## Completion gate

Run the repository’s full checks plus focused tests for resolved overlaps **and** the post-merge corruption audit, then require all of:

```powershell
git diff --check HEAD
git ls-files -u
git branch --all --no-merged master
git status --short --branch
```

Also run `git merge-base --is-ancestor <tip> master` for every requested local and remote tip and scan for conflict markers. A clean ancestry audit is mandatory even when Git reported no conflicts. A green ancestry audit **does not** waive the corruption audit.

A branch in scope passes this gate when it is an ancestor of `master`, or when the run record gives its class with the evidence: automation, or superseded with the user's decision not to merge it. A contained branch must be merged. A superseded branch that still waits for the user's go does not pass: the run is not done. `git branch --all --no-merged master` may list only the recorded automation and superseded branches.

## Publish and clean up

Do these steps after the completion gate passes and `master` is pushed.

1. **Promote to the public mirror.** When the repository instructions name a public mirror or a promote command, run it from a clean checkout of the pushed `master` SHA, for example a new temporary worktree. `git status --porcelain --ignored` must show nothing but dependency folders. Run the dry-run first. Make sure that only non-sensitive paths go out and that the deny list keeps private files private. Then apply it, run the mirror's checks, commit and push the mirror. Record the mirror commit. When a path is sensitive or the dry-run fails, do not apply. Open an issue in the private repository, never in the mirror.
2. **Remove stale worktrees.** Remove a registered worktree with `git worktree remove <path>` only when all of these are true:
   - it is on a named branch, and `git merge-base --is-ancestor <branch> master` exits 0;
   - the branch tip is not on the first-parent line of `master` (`git rev-list --first-parent master` does not list it). A new worktree that another session made at any `master` commit looks merged, but its tip is on that line. A fast-forward merge is kept too; that is safe;
   - `git worktree list --porcelain` does not mark it `locked`;
   - `git status --porcelain --ignored` shows nothing but dependency or build folders (for example `node_modules/`, `dist/`). An ignored `.env` or scratch output is work: keep it.

   Remove the temporary worktrees of this run in the same way. Keep every other worktree, detached ones included, and report it with the reason. Branches stay.
3. Move the main checkout to `master` when it is clean and its branch is in `master`.

## Final report

State:

- merge and follow-up commit IDs (including corruption-repair commits);
- for each pull request and each branch without one: the reviewed SHA, the review verdict, the committed review path, the check results, and the fixed or open findings;
- which branches were already ancestors of `master`;
- every conflict or semantic overlap and why the chosen behavior is current;
- **contract audit**: what was preserved, what almost regressed, what was repaired;
- updated versus stale uncommitted work and where it remains preserved;
- exact verification results, warnings, and device/external gaps;
- whether `master` was pushed and how far it is ahead of its remote;
- for each branch in scope: its class (contained, superseded, automation, records, work) and the reason when it was not merged;
- each branch that waits on the user (no class from the evidence, a review that failed and stopped, or a superseded branch without the user's decision), with the question. The run is not done while one waits;
- the mirror promote: the mirror commit, or why it did not run;
- the worktrees that were removed, and the dirty ones that were kept.

## Red flags

- Merging only the open pull requests when the user named no tips, and leaving other unmerged branches without a recorded reason.
- Ending the run with merged public work missing from the mirror, or with clean merged worktrees left in place.
- Merging a branch without a pull request before a `review-past-commits` run over its range.
- Merging a pull request because its checks are green, without an independent review.
- Reviewing one head SHA and merging a newer one.
- The author reviewing their own pull request, or `gh pr merge --admin` past branch protection.
- “Merge every branch separately” when some are ancestors.
- “Take the newest file” without tracing behavior.
- Treating uncommitted changes as branch history.
- Running `checkout`, `stash`, `reset`, or cleanup in a dirty linked worktree.
- Claiming completion without proving all requested tips are ancestors of `master`, or recorded as automation, or as superseded with the user's decision.
- Taking `ours`/`theirs` on install/packaging/skill trees without a contract audit.
- Declaring success when docs describe one ownership model and install still ships the opposite.
- Keeping a merge that deletes resolve/audit/sync helpers “because tests still pass.”
- Preferring in-repo copies of dependencies a prior tip intentionally externalized, without a new recorded decision.
- Re-shipping vendor trees a prior tip removed without an explicit new decision in a commit or checkpoint.
