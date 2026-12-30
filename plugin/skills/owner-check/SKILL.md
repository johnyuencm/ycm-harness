---
name: owner-check
description: >-
  Verifies a finished or nearly finished result as its owner would: use it as
  its receiver does, compare it with the best reference, and report only the
  few faults that matter. Has a filter for findings and a stop rule, so the
  check ends. Use before calling any work done, or when the user says that the
  work settles too early, that checks pass but the result is bad, that
  problems were not discovered, or that reviews nitpick and never end.
---

# Owner check

A check fails in two ways. It **settles**: every test passes, and the receiver still sees a bad result at once. Or it **never ends**: each round finds new small things. This skill prevents both.

```
set the bar ─► use the result ─► filter the findings ─► fix ─► check the fixes ─► verdict
 (then frozen)                    (at most 5 + harm)            (one time)        (always ends)
```

Words: the **result** is the thing to check, of any kind. The **receiver** is the person or system that uses it. The **checker** did not make the result; use a fresh agent if you made it or managed the work. A project manager uses the thinking of this skill from the start: the bar (step 1) and the filter (step 3).

## 1. Set the bar, then freeze it

Write these four lines before you look at the result. Take them from the request, not from the work that was done.

- **Goal:** what the receiver must be able to do or get, in one sentence. Quote the user's own words where they exist.
- **Uses:** the 1 to 5 most important ways in which the receiver uses the result, from start to end.
- **Reference:** the best real example of such a result, or the real thing that it represents.
- **Limits:** what truly cannot change (resources, time, rules). A limit needs a measurement or a source. "It was easier" is not a limit.

The bar does not move during the check. A new wish is new work: give it to the user, not to this check.

## 2. Use the result

- Do each use from start to end on the thing that the receiver gets, in the receiver's conditions. Take no shortcut that the receiver does not have.
- Compare with the reference, side by side, at full detail.
- Passed tests are not proof that a use works. A test shows only what it looks at.
- A problem that the user reported is always in the check. Try to reproduce it first. Do not explain it away without proof.

Record what you did for each use, and what you saw.

## 3. Filter the findings

A finding stays only if all four answers are yes:

1. **Seen:** will the receiver meet it in one of the uses, or be harmed by it without seeing it (loss, danger, a false statement)?
2. **Proved:** can you show it, with steps or evidence?
3. **Matters:** does it stop a use, give a wrong result, or make the receiver trust or want the result less?
4. **Worth it:** is the gain for the receiver larger than the cost and the danger of the fix?

Delete the others. Do not list them, not even as "minor" or "nice to have". Report only their number.

Then make the list short:

- Put findings with one cause together. Name the cause, not each symptom.
- Rank by harm to the receiver. Keep at most 5. Harm of the type in question 1 (loss, danger, a false statement) always stays, above the 5 if necessary.
- The largest distance to the reference is a finding, also when nothing is broken. This stops the check from settling.
- Taste, style, rare cases that harm nobody, and "could be better" without a receiver who notices are not findings.

**No findings is a good result.** Do not search for more to fill the list.

## 4. Fix, then check one time

- Fix the findings from the top, at the cause.
- Then check only two things: is each finding gone, and did a fix break one of the uses?
- Do not start a new search in this round. A new finding counts only if a fix caused it, if it stops a use, or if it does harm (question 1).
- If a finding is still there, fix it one more time, with a different method. If it stays after that, stop. Report it with the cause, what was tried, and the one decision that is necessary.

So a check has at most 1 full round and 2 rounds for fixes. More rounds need the user's request.

## 5. Verdict

Give exactly one:

| Verdict | When |
|---|---|
| **DONE** | Each use works, and no finding is open. |
| **DONE, WITH LIMITS** | Each use works. What stays open comes from a limit of the bar; show its measurement. |
| **NOT DONE** | A use fails or a finding is open. Name the next action and who does it. |

Never write DONE to finish sooner. Never write NOT DONE for something that the filter deleted.

## Report

```
Bar:       goal / uses / reference / limits
Verdict:   DONE | DONE, WITH LIMITS | NOT DONE
Uses:      for each use: works or fails, and the evidence
Findings:  at most 5, plus each harm finding (question 1): what the receiver meets, the proof, the cause, the fix, its state
Deleted:   number only
Not checked: what, and why
```

For examples from different kinds of work, read [examples.md](examples.md).
