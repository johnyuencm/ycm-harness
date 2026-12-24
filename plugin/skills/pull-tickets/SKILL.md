---
name: pull-tickets
description: >-
  Pull every pending GitHub task (open issues, open PRs that need a review or a
  fix, and GitHub Project backlog items) across the user's repos, rank them by
  one priority score, claim the top three, and work each via ycm-harness-work-lite.
  Use for /pull-tickets, backlog execution, PR review or PR fixes when not ready-for-human.
disable-model-invocation: true
---

# Pull Tickets

Pull the **agent frontier** from every pending source on GitHub, prioritize it as one list, work the top **3** via **`ycm-harness-work-lite`**, then close issues, fix or review PRs, and move Project items.

```text
sources: issues  ─┐
         PRs     ─┼─► drop ready-for-human / blocked ─► score ─► top N ─► claim ─► lite run each ─► report
         Project ─┘                                                    (implement | review | fix-pr)
```

## Agent eligibility (default policy)

**In scope:** any open **issue**, open **PR**, or open **GitHub Project item** (including draft items) that does **not** carry `ready-for-human`.

**Out of scope:** anything labeled `ready-for-human` (device validation, ops, secrets, vendor decisions, human merge approval).

`ready-for-agent` is a strong positive signal but **not required**. Unlabeled issues and draft PRs are eligible unless `ready-for-human`.

**Compose with (not duplicate):** `to-tickets`, `create-github-tickets`, `triage`, `wayfinder`, **`ycm-harness-work-lite`**.

**Do not** use bare `implement`, full `ycm-harness` goals/worktrees, or orchestrator-authored product code.

## Tracker setup

1. Read project tracker docs when present: `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`.
2. Else read `plugin/skills/ycm-harness-work/github-tickets.md` for `gh` conventions.
3. **Scope.** When the request or the routine prompt names one repository (for example "Repository: OWNER/REPO"), scope is that repository only; this keeps single-repo routines single-repo. Otherwise the default scope is every non-archived repo owned by the authenticated user (`gh api user -q .login`) and by each of that user's orgs (`gh api user/orgs -q ".[].login"`). If `gh api user/orgs` gives 403 (a session bound to its repositories), use the owners that the routine prompt names. Else use your login plus the owners that the owner row in [When GraphQL is blocked](#when-graphql-is-blocked) prints. That row misses an org where you wrote no open issue or PR, so the routine prompt's owners win when it names them. With the `here` arg inside a repo clone, scope is that repo only (owner/repo from `git remote -v`). Archived repos are always out of scope.
4. Work each item inside a local clone of its repo. Look for the clone under the workspace root first; run `gh repo clone` only when none exists.

## Invocation args (optional)

| Arg | Effect |
| --- | --- |
| `#81` / parent URL | Scope to epic children (`Part of #81` or sub-issues) |
| `here` | Only the repo of the current clone |
| `repo:OWNER/REPO` / `owner:NAME` | Only that repo, or only that owner's repos |
| `project:OWNER/N` | Only items of that GitHub Project |
| `issues-only` | Skip open PRs and Project drafts |
| `prs-only` | Only open PRs |
| `backlog-only` | Only GitHub Project items |
| `limit:N` | Items to work (default **3**) |
| `dry-run` | Rank only |

## Phase 1 — Pull

1. **Auth.** Run `gh api user -q .login`. Stop only if it fails. In a Claude cloud session `gh auth status` exits 1 ("The token in GH_TOKEN is invalid") while REST works. That alone is expected: go on. Project items need the `project` scope (`gh auth status` lists scopes). If it is missing, say so and continue without Project items (`gh auth refresh -s project` is a human step).
2. **Issues:** for each owner in scope, `gh search issues --owner <owner> --state open --archived=false --limit 200 --json repository,number,title,labels,assignees,createdAt,updatedAt,url` (add `--label` only when the user scoped a label). In `here` scope use `gh issue list --state open`. On a GraphQL 403, use the [REST form](#when-graphql-is-blocked).
3. **PRs:** unless `issues-only`, `gh search prs --owner <owner> --state open --archived=false --json repository,number,title,labels,isDraft,author,url`, plus `gh search prs --review-requested @me --state open` for PRs in other owners' repos that wait on you. In `here` scope use `gh pr list --state open`. For each PR read `gh pr view <n> -R <repo> --json statusCheckRollup,mergeable,reviewDecision,headRefOid,additions,deletions`. On a GraphQL 403, use the [REST form](#when-graphql-is-blocked).
4. **Project backlog:** unless `issues-only` or `prs-only`, for each owner run `gh project list --owner <owner> --format json`, then `gh project item-list <N> --owner <owner> --format json --limit 500`. Keep items whose Status is not Done or Closed. Read the `Priority`, `Status`, `Size` and iteration fields when present. A Project item that points at an issue or PR merges with that issue or PR (one entry, fields combined). A draft item becomes its own `kind: implement` entry.
5. Fetch `number`, `title`, `body`, `labels`, `assignees`, `createdAt`, `updatedAt`, `issue_dependencies_summary`; for PRs also `isDraft`, `reviewDecision`, `additions`, `deletions`.
6. **Drop:** `ready-for-human`; `wontfix`; assigned to someone else (unless overruled); open issue blockers.
7. **PR frontier filter (never skip).** Select PR review targets with `node <this skill dir>/frontier.mjs --repo OWNER/REPO --records-dir <checkout of the default branch>`. It reads `record-globs.json` next to it, and applies these rules:
   - **Record PR:** a PR whose changed files ALL match `recordGlobs` in `record-globs.json` is a record PR. Your own PR is also a record PR when its changed files ALL match `recordedTailGlobs` and have a file type in `recordedTailTypes`. A script there (for example `docs/reviews/fix.sh`) makes it a work PR. Classify by changed files, never by branch name (`claude/pull-tickets-run-*` is also used for real work). Record PRs are never `kind: review`. List them for merge ordering only. A PR that mixes one work file (for example an executable `artifacts/verify-*.sh`) with records is a work PR and gets a normal review.
   - **Recorded tip:** skip a PR whose head SHA already has a record (merged records in `--records-dir`, plus the records of your own open record PRs). An unchanged tip is never re-reviewed. `--records-dir` reads only review records: a `*.md` file that matches `reviewRecordGlobs` in `record-globs.json`, the same rule as for the records of open PRs. Other Markdown (a README, a verify note) names no reviewed SHA. Run records in `docs/agent-wiki/` do not count as merged records either. The globs match each path relative to the `--records-dir` folder, so give the root of the checkout: a subfolder such as `<checkout>/artifacts` matches nothing, and then every PR stays eligible for review. A `--records-dir` with no review record prints `warning: --records-dir "<dir>" holds no review record ...` on stderr; the run goes on. `--records-dir` does not read `.claude/` or `.worktrees/`, because local worktree files are not merged records.
   - **Recorded tail:** also skip your own PR when a record names one of its commits S, and every path from S to the head matches `recordedTailGlobs`. Each of these paths must also have a file type in `recordedTailTypes` (records, run records, wiki and architecture pages, not scripts).
     Own rule: the tail rule, branch records and a record PR by `recordedTailGlobs` apply only when the `gh` user is the PR author. A foreign PR is skipped only when a record names its exact head.
     In an open PR (a record PR or a branch), only files that match `reviewRecordGlobs` are read as records. A body ref `OWNER/REPO#N` to your own open PR in another repo adds the review records in that PR's branch.
     `recordedTailGlobs`, `recordedTailTypes` and `reviewRecordGlobs` are not CI lists.
   - **Output:** skipped PRs print in two groups: `already recorded at this head` and `recorded by an earlier review, only record files since`. A tail line shows the reviewed SHA. A line for a record in a linked PR also shows that PR. In `--json`, each `recorded` PR has `reason` (`head` or `tail`) and `recordedSha`. It also has `recordedIn` (`OWNER/REPO#N`) when the record is in a linked PR in another repo.
   - **`gh` failures:** a failed `gh pr list` falls back to the REST PR list. When that fails too, the run stops: `frontier.mjs` exits non-zero and **Fail closed** below applies. Any other `gh` failure (a record, rename, commit, compare, cross-repo ref or user read) means "review". When it keeps a PR eligible, it prints a `warning:` line on stderr, at most one per PR and cause. A PR that another record still covers prints no warning. Expected misses stay quiet: a record file that is not at the head (HTTP 404) and a body ref to an issue. The exit stays 0. Copy every `warning:` line into the session report.
8. Tag each survivor:
   - `kind: implement` — an issue or a Project draft item.
   - `kind: review` — a PR from the filter's `review-eligible` list with no passing review yet.
   - `kind: fix-pr` — a PR (yours or agent-authored) with failing checks, merge conflicts, or `reviewDecision: CHANGES_REQUESTED`. Fix it on its branch. Never force-push someone else's branch.
   - `kind: decide` — the item needs an owner decision. Do not work it; list it in the report.
9. `gh issue view` / `gh pr view` when criteria or test plan are thin. On a GraphQL 403, use the [REST form](#when-graphql-is-blocked).

### When GraphQL is blocked

The Claude cloud GitHub proxy rejects every GraphQL call with a 403. The error text contains `GitHub GraphQL is not available`. These `gh` commands use GraphQL: `issue list|view|edit|close|comment`, `pr list|view|edit|checkout|comment`, `search issues|prs`, `repo clone`, `project`. `gh pr diff <n>`, `gh api repos/...` and `gh api search/...` use REST and still work. `frontier.mjs` falls back to REST by itself; its other reads (records, commits, compare, `gh api user`, cross-repo refs) are REST already, so the own rule still works. When a `gh` command prints that 403, use the REST form (`O/R` = owner/repo, `N` = number):

```bash
# gh api user/orgs  (403 in a session bound to its repositories): owners where you are OWNER or MEMBER and wrote an open issue or PR.
# Run for K=issue, then K=pull-request. pipefail keeps gh's exit code through sort -u.
set -o pipefail; gh api -X GET search/issues -f q='author:@me state:open is:K' -f per_page=100 --paginate \
  --jq '.items[] | select(.author_association | IN("OWNER", "MEMBER")) | .repository_url | split("/")[4]' | sort -u
# gh search issues --owner O --state open --archived=false
gh api -X GET search/issues -f q='user:O state:open archived:false is:issue' -f per_page=100 --paginate \
  --jq 'if .incomplete_results then error("incomplete_results") end | .items[]'
# gh search prs --owner O --state open --archived=false
gh api -X GET search/issues -f q='user:O state:open archived:false is:pull-request' -f per_page=100 --paginate \
  --jq 'if .incomplete_results then error("incomplete_results") end | .items[]'
# gh search prs --review-requested @me --state open
gh api -X GET search/issues -f q='review-requested:@me state:open archived:false is:pull-request' -f per_page=100 --paginate \
  --jq 'if .incomplete_results then error("incomplete_results") end | .items[]'
# gh issue list --state open  (the issues endpoint also returns PRs: drop them)
gh api --paginate "repos/O/R/issues?state=open&per_page=100" --jq 'map(select(.pull_request == null))[]'
# gh pr list --state open
gh api --paginate "repos/O/R/pulls?state=open&per_page=100"
# gh issue view N / gh pr view N  (PR: mergeable, head.sha, additions, deletions; mergeable can be null until GitHub computes it)
gh api repos/O/R/issues/N
gh api repos/O/R/pulls/N
# statusCheckRollup = check runs + commit statuses
gh api --paginate "repos/O/R/commits/<head sha>/check-runs?per_page=100" --jq '.check_runs[] | {name, status, conclusion}'
gh api "repos/O/R/commits/<head sha>/status" --jq '{state, total_count}'   # total_count 0: no statuses, ignore "pending"
# reviewDecision: last APPROVED / CHANGES_REQUESTED / DISMISSED per reviewer (ignore COMMENTED, PENDING)
gh api --paginate "repos/O/R/pulls/N/reviews?per_page=100" --jq '.[] | {user: .user.login, state}'
# gh issue edit N --add-assignee @me  (also PRs). Prints the assignees: stop if your login is missing (GitHub drops it silently).
gh api -X POST repos/O/R/issues/N/assignees -f "assignees[]=$(gh api user -q .login)" --jq '[.assignees[].login]'
# gh pr edit N --add-label ready-for-agent  (also issues)
gh api repos/O/R/issues/N/labels -f "labels[]=ready-for-agent"
# gh issue comment N / gh pr comment N
gh api repos/O/R/issues/N/comments -f body="..."
# gh issue close N
gh api -X PATCH repos/O/R/issues/N -f state=closed
# gh pr checkout N
git fetch origin "pull/N/head:pr-N" && git checkout pr-N
# gh repo clone O/R
git clone https://github.com/O/R.git
```

Search rules:

- `q` needs `is:issue` or `is:pull-request`, else HTTP 422. `user:O` works for a user or an org.
- A non-zero exit means a part list: the search limit (30 requests a minute, each page counts) or `error: incomplete_results` (GitHub timed out). Wait a few minutes (secondary rate limit), then rerun. Never score a part list.
- A search returns at most 1000 items. At 1000 items the list is not complete: split `q` by a `created:` date range and search each part.
- Items use REST names: repo = end of `repository_url`, `isDraft` = `draft`, `author` = `user.login`, `url` = `html_url`. A `pull_request` key marks a PR.

GitHub Projects have no REST form here: skip Project items and say so in the session report.

**Fail closed.** A blocked GraphQL call is not a failure: `frontier.mjs` lists PRs through REST. If `frontier.mjs` exits non-zero, the last stderr line is `frontier: <reason>` (missing or malformed `record-globs.json`, PR list failure on both GraphQL and REST, unreadable `--records-dir`). Do not guess record PRs from branch names or titles and do not skip anything: treat every open PR as `kind: review`-eligible and say so in the session report.

**Repo not attached.** If the `frontier:` line says `Use add_repo`, the session cannot read that repo at all, so this is not a fail-closed case. Attach the repo (`add_repo` in a Claude cloud session) and rerun `frontier.mjs`. If `add_repo` is refused, skip that repo and say so in the session report.

`record-globs.json` is the single list. Keep it equal to the `pull_request` `paths-ignore` in the target repo's `ci.yml`, its `docs-fragments.yml` `paths`, and the guard regex there. The frontier unit test fails when they differ.

## Phase 2 — Prioritize

Score all survivors. Higher wins. Ties: lower number, then older `createdAt`.

| Signal | Points |
| --- | --- |
| User named item/parent in invocation | +100 |
| `security` label or advisory, or `P0` / `priority: critical` | +80 |
| Project `Priority` field: P0/Urgent +80, P1/High +50, P2/Medium +20 | per field |
| `P1` / `priority: high` label (when no Project field) | +50 |
| `kind: fix-pr` (red CI, conflicts, changes requested) | +60 |
| Milestone or iteration due within 7 days | +40 |
| `ready-for-agent` label | +50 |
| `kind: review` (open PR) | +45 |
| `bug` or fix/regression in title/body | +40 |
| Unblocks other frontier items | +30 per dependent (cap +60) |
| Small diff / UI / copy-only | +20 |
| User-reported pain this session | +50 |
| Large feature / migration | −30 |
| Assignee @me | +10 |
| Project Status `In progress` | +15 |
| `P3` / `priority: low` label or field | −20 |

Take the top `limit` across all repos. Present one table with `repo`, `#`, `kind`, `score` and the signals that scored. **`dry-run`** stops here.

## Phase 3 — Claim

Run each claim in the item's repo (`-R OWNER/REPO`). For a Project item, also set Status to In progress with `gh project item-edit` when the Project has a Status field.

```bash
gh issue edit <n> --add-assignee @me   # issues
gh pr edit <n> --add-assignee @me      # PRs
# GraphQL blocked (403): this REST form claims issues and PRs. It prints the assignees: stop if your login is missing.
gh api -X POST repos/OWNER/REPO/issues/<n>/assignees -f "assignees[]=$(gh api user -q .login)" --jq '[.assignees[].login]'
```

## Phase 4 — Work via ycm-harness-work-lite

Orchestrator only. One lite run per item.

### `kind: implement` (issue)

Hand lite: issue link, acceptance criteria, done-when, workspace = repo root.

Follow `plugin/skills/ycm-harness-work-lite/SKILL.md`. After PASS: comment; close when criteria met. On a GraphQL 403, use the comment and close rows in [When GraphQL is blocked](#when-graphql-is-blocked).

### `kind: review` (PR)

Hand lite: PR link, `gh pr diff <n>`, author test claims, done-when = two-phase review PASS (`tech_lead` × `project_manager` debate, then `user_advocate` last).

Checkout PR branch → verify on branch → **review panel** on diff → fix-loop if needed → report.

The panel runs under lite step 3. The seats share one checkout, so lite runs `node <ycm-harness-work-lite skill dir>/review-commit-check.mjs --base <reviewed head SHA>` after each round. For a seat in its own worktree, lite adds `--repo <seat worktree path>`. A review commit that changes a path outside the review paths fails the round.

After PASS: `gh pr comment` with verdict + verify; optionally `--add-label ready-for-agent`. When GraphQL is blocked, use the comment and label rows in [When GraphQL is blocked](#when-graphql-is-blocked). Do not merge unless user asked.

**Every review record names the head it reviewed**, so the next run can skip an unchanged tip. Put this front matter at the top of each record file (`artifacts/review-*.md`, `artifacts/reviews/*.md`):

```yaml
---
reviewed_head_sha: <40-char head SHA of the reviewed PR>
---
```

A record that covers several PRs lists them: `reviewed_head_shas: [<sha>, <sha>]`. Never put a record PR's own head in a review target list.

### `kind: fix-pr` (PR that needs a fix)

Hand lite: PR link, failing check logs (`gh run view --log-failed`), conflict files or requested changes. Done-when = checks green, no conflicts, and an answer for each requested change. Fix on the PR branch and push. Then run the `kind: review` panel on the new head. Comment what changed. Do not merge unless the user asked.

## Phase 5 — Session report

Table with `repo`, `#`, `kind`, status, evidence. List the remaining frontier by score. List each `kind: decide` item with the decision it needs. Raise a GitHub issue for any new problem found during the run.

## Parallelism

Sequential by default. Multitask only when user asks and items touch disjoint files.

## Stop conditions

Ask when nothing eligible; merge/deploy required; verify fails twice; destructive git not requested.

## Examples

- **`/pull-tickets`** — top 3 pending tasks across all your repos: issues, PRs and Project backlog.
- **`/pull-tickets here`** — the same, for the current repo only.
- **`/pull-tickets backlog-only limit:5`** — work the top 5 GitHub Project items.
- **`/pull-tickets prs-only`** — review open PRs.
- **`/pull-tickets dry-run`** — ranked frontier only.
