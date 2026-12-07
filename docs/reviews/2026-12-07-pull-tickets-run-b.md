---
reviewed_head_shas: [d8b31786ce1f7136720b50c06305b19c33a548cc, 94201e4fa43132e22641224ba6872d48169b1386, a9ce61bc3abad5883044c8758905a281f9347ca4]
---
# Pull-tickets run, 2026-12-07, round B

Invocation: `/ycm-harness:pull-tickets` (limit 3, every non-archived johnyuencm repo). The run skips `preMORTEM`. It skips GitHub Projects, because GraphQL is blocked in the cloud session.

Harness source: ycm-harness plugin `pull-tickets` and `ycm-harness-work-lite` skills. Panel: 2 seats for a small ticket. The first seat is tech_lead + project_manager. The last seat is user_advocate.

## Flow

```mermaid
flowchart LR
  P[pull.sh + frontier.mjs] --> S[score] --> C[claim 3 PRs]
  C --> T[tech_lead+PM seat] --> F[fix round] --> U[user_advocate seat]
  U --> R[records commit + review-commit-check] --> V[verdict comment]
```

## Ranked picks

Score 105 = review +45, fix +40, small diff +20. Ties go to the lower number. Round A took the first three ties.

| Repo | PR | Kind | Score | Reviewed head | Verdict |
|------|----|------|-------|---------------|---------|
| johnyuencm/CoursesPlanner | #183 | review | 105 | `d8b3178` | PASS |
| johnyuencm/SImpleFP | #168 | review | 105 | `94201e4` | PASS |
| johnyuencm/ycm-harness | #34 | review | 105 | `a9ce61b` | PASS |

## Per PR

### CoursesPlanner#183

- First seat at `dbaf4f0`: PASS, 1 low (stale `courseAddedNotice` comment).
- Fix `d8b3178`: comment names the unmet-rule-first order.
- user_advocate at `d8b3178`: PASS. Live run with `next dev` and Playwright.
- Records: `543d18f` (`review-commit-check: ok`).
- Follow-up from before this PR: CoursesPlanner#185 (notice does not name the blocked course; success style on a warning; comment grammar).

### SImpleFP#168

- First seat at `43ef7cf`: PASS, 3 lows.
- Fix `0382d6b`: distinct invalid-date message; Revenue tile gives no percent at revenue 0 (pinned assertion changed on purpose); tile shows "—" only.
- Fix `94201e4`: row and Report sheets follow the same rule.
- user_advocate at `94201e4`: PASS, 2 lows. 661 of 661 tests pass on local Postgres 16.
- Fix-loop rule: two rounds each found new lows, so the run stops. The lows are in SImpleFP#172.
- Records: `0b13005` (`review-commit-check: ok`).

### ycm-harness#34

- First seat at `bf144bc`: PASS, 3 lows (negation false positive, `don't` missed, reworded rule file not found).
- Fix `a9ce61b`: wider negation regex, search by both phrases over `AGENTS.md` and package.json `"files"`, 11 files. A mutant table has 24 rows.
- The private repo has the same regex: johnyuencm/harness#289 (with the public regex in a comment).
- user_advocate at `a9ce61b`: PASS, 3 lows (failure messages name only the file; two false failures; narrow plan-and-advance form).
- Fix-loop rule: two rounds each found new lows, so the run stops. The lows are in johnyuencm/ycm-harness#36.
- Records: this commit (`review-commit-check` run before push).

## Issues filed

- johnyuencm/harness#289: the private chat-rule guard regex.
- johnyuencm/CoursesPlanner#185: the add notice of several courses.
- johnyuencm/SImpleFP#172: the bare dash at revenue 0, and the `YYYY-MM-DD` hint.
- johnyuencm/ycm-harness#36: chat guard failure messages and false failures.

## Environment facts

- The SImpleFP `npm test` needs Postgres. Start Postgres 16 on 5432 with role and database `simplefp`, then run `npm run holdings:migrate`. Set `SEC_FIXTURE_DIR=./fixtures/sec`.
- The SImpleFP app start needs `SEC_CONTACT_EMAIL` set to any value.
- CoursesPlanner `next dev` rewrites `AGENTS.md`. Restore it with `git checkout`.
- Worktrees that you make from a fetched SHA are on a detached HEAD. Push them with `git push origin HEAD:<branch>`.

Nothing is merged. All three PRs wait for the owner.

## Remaining frontier

- Score 105, not worked: TravelBuddy-Pro#793, harness#283, OpenApps#186.
- Score 65: SImpleFP#169, OpenApps#187, CoursesPlanner#176, #181, OpenApps#185, SImpleFP#166, harness#282, ycm-harness#33, #35.
- Hermes#5 (`claude/review-2026-12-07-0136`, head `2309c31`) is in the frontier output, but this round did not classify it. The next run must check it.
- Skipped: GitHub Projects (GraphQL blocked), `preMORTEM` (archived).

## Owner decisions (kind: decide)

TravelBuddy-Pro#786 (deploy step), SImpleFP#164, TravelBuddy-Pro#682, fanyou#49, TravelBuddy-Pro#774 item 1, LLMBoardOfDirectors#2, TravelBuddy-Pro#410.
