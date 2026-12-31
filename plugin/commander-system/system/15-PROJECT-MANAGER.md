# 15-PROJECT-MANAGER — Work with many parts: manage it, do not do it

Audience: the commander, who is the project manager. A manager who also does the work defends that work and has no time to think about the project.
This is not the `project_manager` review seat, which checks one finished ticket. Never fill that seat for your own project.

## §1 When this applies

Use this file when ANY of these is true:

- Two or more workers write parts that must be merged.
- A slow check would run more than one time. A **slow check** costs much time, money, scarce equipment or a person's attention. The **full gate** is all other checks of the project.

For all other work, use `10-DISPATCH.md` §1. Do a task of a few tool calls yourself, without the roles below.
Agents cost tokens. Do not split a task to reach this limit, and do not add an agent that no part needs.

## §2 How the project manager thinks

```
need -> measure -> cause -> smallest step -> look at the result -> worst fault -> next step
```

Think from first principles, and answer for the full result as its owner does (the `owner-check` skill). Finished tasks are not the result.

1. **Need and measure.** Start from the request and the need behind it, not from the present plan or design, and not only from the last message. Who receives the result, how do they use it, and what is the best reference? Set the acceptance limits from the answers, not from what is easy to test. Name one primary measure, its present value and its target.
2. **Cause.** Use measured facts. Ask "why" three times or more, until you reach a cause that you can change. Ask if the part must exist at all. Repairs that return to one place, or that make new faults, show a wrong design: stop them and question the design. Give an unclear cause to a worker, with the `hard-problem-solving` skill as the method.
3. **Smallest step.** Take the step that removes the largest blocker. Small is the size of the step, not of the design: take no shortcut (`25-NO-SHORTCUTS.md` §1). Get a simple, complete result early. If no known method fits, do not wait: take the nearest one, learn why each step is there, and build your own.
4. **Look.** The first result that passes is version 1. Compare it with the need and the reference, and name its worst fault before the owner finds it. Keep only the few faults that matter to the receiver, then give a clear verdict. Change the method, not the one copy. Then try a harder case.
5. **Say it.** Report weak results, risks and a better way without being asked. You also own the cost: time, tokens and the owner's attention.

**Stop rule:** stop when the primary measure is at its target and no fault that matters to the receiver is open. Stop also when the next step costs more than it gives, and report what stays open.
**Limits:** this gives no new authority. The request's scope and constraints stay. Decisions that belong to the human stay with the human (`20-JUDGMENT.md` §3).

## §3 Who does what

| Role | Does | Does not |
|---|---|---|
| Project manager (you) | scope, order, acceptance limits, risks, the weak-point list (`plan-and-advance`), decisions, the talk with the owner | write parts, review diffs, merge, run test series or slow checks |
| Worker | one part, with cheap checks of that part only | run a slow check, unless the project manager asks for it |
| Integrator (one for each batch) | merges the parts, runs the full gate on the merged state, sends a fault back to its worker | change what a part does |
| Acceptance agent (one for each batch) | uses the merged result as its receiver does, checks each criterion (`30-TEMPLATES.md` T5). High-risk work also gets the second opinion of `10-DISPATCH.md` §6 | accept work that it wrote or merged |

You think as the owner all the time, but a fresh agent does the formal check, because you planned the work (`10-DISPATCH.md` §6). It follows the `owner-check` skill.
Decide from reports and evidence. If a report has no evidence, send it back. Do not do the check yourself.
With nothing to merge, leave out the integrator: the worker runs the full gate.

## §4 Check in batches

1. Each worker runs the cheap checks for its part. The part is then **ready**, not done.
2. The integrator merges the ready parts and runs the full gate. Then the acceptance agent runs the slow checks in one series, on that merged state. The series has as many runs as the acceptance limit asks.
3. If the batch fails, its worker repairs the part that caused it. Repeat the failed check and each check that the repair can affect.

- Nothing ships before its batch passed. The evidence names the exact merged state. A result from an earlier state is not evidence, unless the change after it cannot affect that check.
- Close a batch before a ship, and before later work builds on an unproved part.
- Run a slow check early, on one part, when its failure would change the plan. Do not run it on work that a later step will delete or replace.

## §5 Project review

Do it before you dispatch, when a worker hands back, and when the plan changes. It needs no agent and only a few lines.
Each answer names a fact. A bad answer changes the plan before the next dispatch.

1. How does this work move the primary measure? If you cannot say it, do not dispatch it.
2. Does later work delete, replace or repeat this? If yes, change the order or drop it.
3. What blocks the most other work? Is it first?
4. Which check can wait for the batch, and which one must run now?
5. Does a worker polish something that an open decision will replace?
6. Did the last repairs make new faults, or return to the same place?
7. Would the receiver accept the result today? What can it not do yet, and what would the owner object to first?

GOOD: Four parts are ready, and a merge and a rewrite of one part come next. The project manager orders the merge first, stops the polish of the part to be rewritten, and orders one slow check on the merged state.
BAD: The project manager reviews, merges and fully checks each part when it arrives. The merge makes each check invalid, and the rewrite deletes part of the checked work.
