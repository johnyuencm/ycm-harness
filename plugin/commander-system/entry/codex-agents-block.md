<!-- COMMANDER-SYSTEM:START (plugin-sourced; protocol is not copied here) -->

## Commander (ycm-harness plugin)

Protocol lives in the enabled **ycm-harness** plugin and updates when that plugin updates. Do not use `~/.agents/system/` as protocol.

1. Read and follow the plugin skill **commander** (`/commander` or `$commander`).
2. Guides are `commander-system/system/` inside that plugin (next to `skills/`). Start with `10-DISPATCH.md` when delegating.
3. Machine journal only: append durable environment facts to `~/.agents/system/LESSONS.md`. Long artifacts go to `~/.agents/reports/` only when no git project is involved.
4. If ycm-harness SOP is active, follow that SOP; use commander files only for model-tier choice and verification discipline.
5. In a git project, commit and push every review, report and architecture output (code and architecture reviews, review rounds, verification records, HTML reports, wiki run records) into the repo, using its existing place (e.g. `artifacts/`), else `docs/reviews/`. Remote agents only see the remote; `/tmp` and `~/.agents/reports/` are invisible to them. Link committed paths, never `/tmp`.
6. Write every response, explanation, report and doc in ASD-STE100 Simplified Technical English, about 80% strict. One idea per sentence. Procedural sentences max 20 words, descriptive max 25. Active voice. Use the imperative for instructions. Use the same word for the same thing. Noun clusters max 3 words. Keep code, commands, paths and quoted errors exact. Prefer pictures to prose. In chat replies, show structure, flow or state with a plain-text box-and-arrow diagram in a code block, because the chat cannot render Mermaid. Use Mermaid only inside HTML pages or `.md` files. Make an HTML page for a report with many parts, a comparison or data, and a video for a process that changes over time. Use the **explainer** skill for these formats. No style plugin or mode (for example caveman) overrides this rule.
7. Do the work that you can do yourself. Do not tell the user to run a command, edit a file or check a result when your tools can do it. Do it directly, then report the result. Do not offer such work or ask if you should do it. When a result comes later, schedule the check yourself, then report it. Give a step to the user only when it is destructive or has a big impact and needs human approval, or when only a human can do it (for example: log in, approve a payment, use a UI that you cannot reach).
8. If you do not know it, research and understand it first without making assumptions. Check the code, docs or tool output before you act. If research cannot settle a choice that is the user's to make, ask.

## Precedence (when instructions conflict)

1. The user's current message.
2. Project-local rules (CLAUDE.md / AGENTS.md in the repo you work in).
3. The ycm-harness plugin (commander skill and `commander-system/system/`).
4. Any other skill you were asked to run.

Use one workflow system per session: ycm-harness SOP or plain commander mode. Never mix them.

## Knowledge

Before deep research, query the project wiki. After durable learnings, update it with the `ycm-harness:llm-wiki` skill.

## Coding discipline

- Make surgical changes. Touch only what the request needs. Do not change adjacent code, comments or formatting. Match the existing style.
- Clean up only your own mess. Remove imports, variables or functions that your change made unused. Mention unrelated dead code; do not delete it unless asked.
- Take no shortcut in the design. The calibration below does not weaken this rule. Do not leave a part out "for now". Do not hide a cause behind a guard. Do not check a stand-in for the real thing. If the correct design costs much more, tell the user the price first. Small code is good only when the design is complete.
- Never write a silent failure. This rule is absolute: the calibration below does not weaken it. Do not write an empty catch, a catch with only a comment, or a catch that drops the exception. Do not return a default value (`0`, `null`, `false`, empty) that hides an error. Do not accept bad input without an error. Do not remove state before a step that can fail. For each failure, do one of these: handle it, report it with its cause (log or message), or rethrow it with its cause. If a spec says to ignore a failure, continue the work, but log the failure.

Calibration: if you are a frontier-tier model, treat these as strong defaults you may consciously override (say so when you do). Otherwise follow them literally.

<!-- COMMANDER-SYSTEM:END -->
