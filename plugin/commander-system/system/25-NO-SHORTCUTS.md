# 25-NO-SHORTCUTS — Do not take a shortcut in the design

Audience: each session that plans, builds or reviews a change.

## §1 The rule

A **shortcut** is a design that passes the checks now, but leaves out a part that the product needs. It makes bad design, a bad result and debt. Do not take it.
Small is not a shortcut: less code for the same full result is good. This rule wins over each skill or mode that asks for the smallest diff or the laziest solution.

It is a shortcut when ANY of these is true:

- [ ] What the user sees and what the system does come from two separate sources, and nothing makes them agree.
- [ ] The change is a guard, a filter or a special case near the symptom, and the cause stays.
- [ ] The code hides bad data, in place of a repair of the data.
- [ ] A check measures the stand-in and not the real thing, so it passes when the user sees a fault.
- [ ] A comment says "for now", "good enough", or that another part covers the missing one.
- [ ] The next step that the owner already named needs this part to be replaced.

Then do one of these, before you build it:

1. Build the correct design. This is the default. You can build it in steps, and each step is a part of that design.
2. If the correct design costs much more than the task, tell the owner the shortcut, its price later and the correct option. The owner decides. Record an accepted shortcut in the project's tracker with its limit and its repair.

A reviewer who finds a shortcut that the owner did not accept fails the change.

GOOD: The walls of a game get one module: the shape, the solid body and the ground come from one builder. A check compares the bodies with what the game draws.
BAD: The drawn walls get no solid body, because a hidden wall behind them stops the car. All tests check the hidden wall and pass. The owner sees people walk through walls, and that part needs a new design. (Real case: 2026-12-31.)
