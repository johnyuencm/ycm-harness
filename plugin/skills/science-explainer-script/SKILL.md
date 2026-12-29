---
name: science-explainer-script
description: Create, render and verify an animated science explainer MP4 from an idea, reference video or revision request. Use for narrated YouTube explainers, shorts, what-if stories, Kurzgesagt-style videos, scripts, storyboards, viewer reviews and upload materials. For video requests, deliver the playable video with captions and editable source. Respect requests for script only or approval before rendering.
---

# Science explainer video

Start by identifying the requested deliverable.

- **Make, simplify or regenerate a video.** Produce a playable MP4 in this run. Treat feedback on an active video as a revision unless the user asks only for discussion.
  Save the brief, narration and storyboard as working files. Continue through voice, animation, final render, playback checks and delivery.
- **Script, storyboard, review or upload materials only.** Deliver just the requested work. A review alone never triggers a new render.
- **User requests approval first.** Save the requested draft and wait at that checkpoint. Resume from the saved work after approval.

A video request authorizes a local draft. Never invent script approval or require a second confirmation for a free local render.
Keep paid services, voice cloning, external transfers and publication within the user's explicit permissions.
When a service is unavailable or unauthorized, try an offline alternative. Report any real blocker and the exact unfinished step.

Tell a story that a stranger can follow by ear. Draw original art. Keep channel names, quotations, logos and mascots out of the film.

Full evidence, sources and more examples: `references/style-research.md`. Read it the first time in a session.

## Workflow

### Keep a story brief

Save `<title>-brief.md` beside the script. Read it before each pass. Update it after feedback, edits and rendering.
Record the audience, central question, intended conclusion, stakes and any explicit time limit.
Watch the supplied reference and read its transcript when available. Map its explanations, examples, objections and payoff by timestamp.
Mark gaps in access. Record each requested emphasis separately. Distinguish required points from other brainstorm ideas.

| ID | User point or source time | Priority | Evidence or correction | How to tell it and why it matters | Script beat | Shot | Final time |
|---|---|---|---|---|---|---|---|
| P1 | Who can release a payment? | Required | Check custody terms | Try the same purchase after a freeze | B2 | S3–S4 | Pending |

Keep the user's wording beside any correction. Preserve the underlying question when evidence changes the answer.
Explain the correction in the story. Flag unresolved claims. Ask before dropping a required point or changing the thesis.
Record the reason for each source omission or combination. A memorable example must lead back to the central question.

Study the supplied material and relevant examples such as 3Blue1Brown and Kurzgesagt.
Record a specific source and a technique for each design pass in the brief.
For example, study how a story raises the stakes and how a diagram changes one variable at a time.
Use original words, art and motion. Keep channel references in production notes.

### Carry feedback forward

After each user comment, append one row to the brief. Read the latest rows before each rewrite.
Keep earlier decisions unless a later comment changes them. Mark replaced decisions and explain what changed.
Convert each correction into a test the next draft must pass. Check earlier tests again after each change.

| Revision | User concern | Story decision | Test on the next cut | Result and evidence |
|---|---|---|---|---|
| 2 | The opening assumes context | Start with a purchase that fails | Can a stranger identify the buyer and obstacle in ten seconds? | Pending |

### Choose one story before drafting

Write the intended takeaway in one sentence in the brief. Name one person, one difficult choice and one observable outcome.
Ask what the viewer should expect after ten seconds. Give the direction early. Save the answer for the story.
Write a short spoken pitch linking the situation, task, action and result. Read it without headings or production notes.
If it sounds like a list of topics, rebuild the pitch before expanding it.

Rank the material. Give the central claim the most time. Use supporting facts only where they change the decision.
Group related points in one scene. A point in the brief does not earn a separate scene.
Keep research, side cases and technical details in notes unless the audience needs them to follow the next event.
When the user changes the focus, mark displaced examples as superseded. Never restore them merely to fill the coverage table.

For each passage ask “What does the viewer want to know now?” and “Why does this answer matter to the person?”
Remove it temporarily. If the viewer still understands the choice and its outcome, shorten it or move it to notes.
If a listener has to guess why something happened, restore the missing context. Slow down at the hard part.
For example, a seller wants to know if a customer’s money is good. Show what the seller can get for it.

### Pick a presentation that makes the point visible

Start with the simplest decision a stranger can make. Give the viewer a role and a reason to care within ten seconds.
When asked for examples, inspect relevant work across the requested platforms. Distinguish playback from descriptions and reporting.
Choose a technique for this audience. Record why it helps and what you dropped. Do not assume a channel style is the answer.

For an abstract idea, try one narrator and one familiar object. Change one property at a time.
For example, offer the viewer a fictional banknote. Turn it over to reveal the promise. Ask whether the bank can keep it.
Pair ten notes with ten matching assets. Remove one asset. Hold the empty space so the viewer spots the problem.
Return to the same note and let the viewer decide. Keep the unit, position and color consistent across comparisons.
When a hidden debt changes the answer, draw extra claims against the same assets. A small label alone can leave the opposite impression.
Use a character only when their choice drives the explanation. Cut technical detours that interrupt the choice.

### Design 1 — Write the script

1. Assume the viewer has never read the chat, title, source or brief. Build a STAR outline before writing.
   - **Situation.** Introduce a person, a place and an ordinary activity. Show how life usually works before explaining the disruption.
   - **Task.** What changed? What must this person do now? Show who cares and what failure costs.
   - **Action.** Follow one attempt at a time. Explain why it makes sense, what happens and why the next attempt follows.
   - **Result.** Return to the opening person. Show what changed, why it worked and what remains uncertain.
   Keep the structure in the notes. Tell a continuous story in the narration.
2. Check claims against reliable sources. Verify numbers and comparisons. Separate observations, assumptions and predictions in the claims sheet.
3. Arrange the points into a causal story. Give each beat an ID, a question, an explanation and a consequence.
4. Write the full narration and dialogue. Let each consequence raise the next question. Resolve the original decision in the close.
5. Read it aloud without pictures. Run the layperson review below. Check the revised argument against the brief.
6. Without an explicit limit, let the story determine runtime. Estimate duration afterwards at about 150 spoken words per minute.
   Include time for demonstrations and pauses. The tables below are examples. Preserve depth even when a shorter hook works.
7. Save the script and claims. For a video, continue directly to the storyboard unless the user requested a checkpoint.

### Layperson reviewer agent

Spawn a separate agent with a fresh context and no inherited history. On Codex use `fork_turns="none"`.
Give it only the material a viewer has reached. Withhold the brief, title, research, intended answer and earlier reviews.
Ask for a retelling before suggestions. Send these requests separately. Wait for the first answer before revealing the rest.

1. Send only the first ten seconds of narration at the intended pace. Ask the following.
   > You are a passerby with no specialist knowledge. Use only what you hear. Do not use tools.
   > Who is here? What is happening? Where do you think this is going? What do you want to find out? Quote the first confusing words. Say what you had to guess.
2. Send the actual remaining narration in order. Never substitute an outline or a summary.
   > State the main point in one sentence. Did the story deliver what you expected? Retell the situation, goal, attempts and result. Why did each step follow?
   > Where did you first lose the thread, need a definition or stop caring? Which question remains unanswered?
3. Compare the retelling with the brief. Curiosity about the answer is welcome. Confusion about the situation needs a rewrite.
   Repair the earliest missing link in the narration. Give a concrete example or a pause before adding another idea.
   Remove a detour if the viewer remembers it instead of the point. Keep the context needed to understand the next step.
4. Repeat with a new agent after substantive changes. Record the quoted gap, fix and retest in the brief.
   Pass when a stranger can predict the direction and retell the central point without coaching. A complete checklist cannot overrule a confused retelling.
   If agents are unavailable, label a solo read as a fallback. Never claim an independent pass for that read.

### Claude second opinion

Keep the layperson agent. Use Claude as a separate reviewer when available and authorized.
For an explicit Claude request, use Claude and report any access failure. Never label a substitute review as Claude.
Give each reviewer a separate fresh session. Keep their answers hidden from each other until both finish.
Send Claude the same opening first. Wait for its response. Then send the full remaining narration in that session.
Use only the intended draft. Exclude chat history, tools, secrets and private production notes.
With Claude Code, check `claude --help`. Run outside the project with tools disabled.
Pipe the opening and the viewer prompt to `claude -p --tools "" --session-id <new-uuid>`.
Pipe the second prompt and remaining narration to `claude -p --tools "" --resume <same-uuid>`.
Never resume the author's session or send the brief as an answer key.

Ask Claude to separate comprehension blockers from curiosity, pacing preferences and factual concerns.
Ask where the viewer first confuses two people, amounts, locations or times. Ask which event or term needs a reason.
Compare both retellings against the actual story. A single credible missing step warrants investigation.
Verify disputed facts against sources. Do not decide by vote. Preserve intentional suspense when the story answers the question.
Record each reviewer's evidence, decision and reason in the brief. Include the affected line and the result of the fresh retest.
Rerun the blind passes after material fixes. Review facts separately. Reviewer feedback never grants permission to publish.

### Design 2 — Build the storyboard

Save `<title>-storyboard.md` separately. Map each script beat to as many shots as the explanation needs.
For each shot, ask “So what?” Name what the viewer expects, what changes and why the next choice matters.
Choose a clear focal point. Use contrast, scale, movement or a pause to guide attention.
Invite a prediction before a reveal. Preserve recognizable objects across cuts so viewers can compare outcomes.
Show the cause in motion. Avoid repeating the narration as screen text.

| Shot / point / beat | Speaker and exact cue | Viewer question | [VISUAL] Start → action → result | Focus and payoff | Transition / timing |
|---|---|---|---|---|---|
| S4 / P1 / B2 | Narrator, “Try again.” | Can we spend it? | Hold balance steady → freeze account → payment stops | Highlight available funds falling to zero | Hold, then follow the unpaid order |

Show the setting before cutting to a diagram. Keep the person or object visible across changes of scale.
Let each result register before introducing a new cause. Check the actual first ten seconds with sound.
If editing changes the meaning or pace, repeat the layperson review with the timed opening and affected sequence.
Review the sequence without sound. Check that each change is visible and supports the spoken claim.
Compare both designs with the brief before production. Revise both when an explanation changes.

### Produce and verify

Combine the revised script and storyboard in the renderer. Execute “Make the video” below.
Verify the finished cut against the brief. Map required points to actual timestamps. Prepare the upload sheet for YouTube requests.

## Structure

Hook, promise, simple model, "But", fix, bigger "But", best answer, honest limit, wide hopeful close.

| Act | 5 min (~750 words) | 10 min (~1,500 words) | Job |
|---|---|---|---|
| Hook + promise | 0:00-0:30 | 0:00-0:45 | Scene, paradox or what-if with a clock; stakes; what we will figure out |
| Simple model | 0:30-1:30 | 0:45-2:30 | The one mechanism the viewer needs; one analogy |
| First fix + "But" | 1:30-2:30 | 2:30-4:00 | Obvious solution; why not enough; scale comparison |
| Better fix + bigger "But" | 2:30-3:40 | 4:00-5:45 | Clever solution; its cost |
| Best answer + honest limit | 3:40-4:30 | 5:45-9:15 | Combine; what it cannot do and why; a tempting idea that fails |
| Close | 4:30-5:00 | 9:15-10:00 | Callback to the hook image; zoom out; hopeful last line |

Use the table as a pacing example. For a requested short, borrow only the story structure from `ycm-harness:what-if-reel`. Keep the delivery rules above.

## Voice rules

- Talk to one person. Put "you" inside the scene. Use "we" for humanity. Use "I" only for a joke.
- Use plain sentences. Spend several sentences on an unfamiliar situation. Explain who acts, why and what changes. Pause for the listener.
- Concrete verbs and bodily images for processes: heat "piles up", a panel "glows it away".
- One technical term per idea. Define it at once, then always use the same word.
- Calm and optimistic. Never shout, sell or panic.
- Hedge in one word: "probably", "most scientists think", "in theory".

## Devices

- **Hook.** Give the viewer a familiar foothold and one puzzle in about ten seconds. Unfold the background at a natural pace.
  “Earth cuts off Mars” leaves the viewer guessing what stopped. Try “Imagine someone offers you a hundred Martian dollars. Would you take them here on Earth? Turn the bill over.”
- **Scale:** never leave a big number bare. Turn it into a familiar object, place or time. If it is beyond intuition, say so and switch to an image.
- **Analogy:** one everyday analogy per mechanism, and it must map onto the real cause. Say where it breaks when the break matters.
- **Turns:** open each act with the question the viewer now has, and answer it. Let consequences create turns. Vary the phrasing. Use spoken signposts at seams: "Let's zoom in", "Now the hard part", "Back to...".
- **Humour:** dry understatement after a big fact, about once a minute. Never in the sentence that carries the key mechanism. Never about real victims.
- **Honesty:** say the simplification out loud once. Keep "we know", "we think" and "we guess" apart. Show why a tempting idea fails; it is often the best "But".
- **Ending:** call back to the hook image, zoom out, end on agency or wonder. Keep any sign-off separate from the last story line.

## Argument check

A wrong reason hurts more than a missing one, because viewers repeat it. For each "why" in the script:

- Name the real cause. Test it: if this reason were false, would the conclusion change? If not, it is a side point. Move it to the right beat. Cut only material outside the required points. Record why.
- Test the missing step. For example, finding metal in space does not establish how much can reach a market at a competitive cost.
- Apply corrections to the brief, script, claims, storyboard and affected shots. Keep unrelated files unchanged.

## Characters (when the video uses them)

The genre uses one narrator. When the user wants characters, keep the narrator for every explanation and give characters short lines: the viewer's question, a reaction, a joke, a "But". A character line never carries a mechanism the viewer must learn.

## Output format

```markdown
# <Title> (draft <date>)
Question: <one line>. Length: <min> min, <words> words. Cast: NARRATOR (+ characters).

## B1. <Beat name> (<point IDs>)
NARRATOR: <text>
MAYA: <text>

## Claims sheet
| Claim | Number | Source or calculation |
## Simplifications made
## Changes from the reference and reasons (see brief)
```

## Make the video

Use the delivery rules at the top of this skill. Borrow rendering code from other skills without importing their script or pilot approval steps.

1. **Find a working path.** Inspect project instructions, prior run notes, output and audit folders, source archives, voice assets and render logs.
   Check which commands actually succeeded. Keep the reference and older cuts intact unless the user requests cleanup.
   Work in a separate folder with a distinct output name. Use project conventions for tracked source and ignored media.
2. **Choose the renderer.** Reuse a working project renderer first. For HyperFrames, use the sibling `study-explainer-video/scripts/lib.mjs` and `study-explainer-video/templates/story.mjs` for landscape.
   For vertical video, use the art and layout helpers in `what-if-reel/templates/stories.mjs`.
   If HyperFrames cannot run, use Canvas or SVG frames and FFmpeg. Do not let a missing builder end the video task.
3. **Prepare sound.** Use an authorized voice. Use a paid voice only after the user approves the cost.
   Before you run a builder without that approval, unset `ELEVENLABS_API_KEY`. The landscape builder uses the paid voice when that key is set.
   The landscape builder also makes its own clips and `schedule.json`. Take the captions from that file.
   For offline work, use local Piper with an installed model or the platform voice.
   Generate separate clips per sentence or beat. Listen to a sample. Measure each clip including pauses.
   Write `schedule.json` with shot ID, narration, start and end in seconds, visual action and cue times.
   Build SRT captions from the same timing. Disclose estimates. Keep music below speech.
4. **Animate.** Reuse art and draw each state from the shot time. Match the visible change to the spoken cue.
   Render a short pilot including the opening and the hardest comparison. Inspect with sound, fix problems and continue to the full film.
   With the landscape template, adapt the beats and art, run `node story.mjs`, then run the HyperFrames check and render commands.
   With Canvas, stream RGBA frames to FFmpeg or write numbered PNGs. For 1080p at 24 fps, draw 1920 × 1080 frames.
   For numbered frames starting at zero, use the following example with your actual names and frame rate.

```sh
ffmpeg -framerate 24 -start_number 0 -i frames/%06d.png -i mix.wav -i captions.srt -map 0:v:0 -map 1:a:0 -map 2:s:0 -c:v libx264 -pix_fmt yuv420p -c:a aac -c:s mov_text -movflags +faststart film.mp4
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,duration,nb_frames -of json film.mp4
ffmpeg -v error -xerror -i film.mp4 -map 0:v:0 -map 0:a:0 -f null -
```

5. **Check the actual file.** Wait for encoding to finish. Check the exit status, streams, dimensions and duration against the schedule.
   Decode the whole video and audio. Listen to the opening and ending. Check the action and result of every shot.
   Check labels, counts, narration, cuts and caption clearance. Fill in final times in the brief. State what you sampled.
   If an edit changes speech, regenerate the affected audio, schedule, captions and render. Repeat the checks.

### Blind review of the finished video

Use a new layperson agent with no script history. If the user names a reviewer model, use it. Give only the finished MP4 and a neutral task.
Ask for a reaction after the first ten seconds before continuing. Then have the reviewer listen through the end and inspect visuals throughout.
Ask what stuck, when attention first dipped, whether the ending paid off and which single change would help most.
Request timestamps, sampling details and any sound or visual issue. Compare the retelling with the intended takeaway.
When producing a film, fix material misunderstandings and recheck the affected sequence. For review-only requests, report findings without edits.
If playback or delegation is unavailable, disclose that limit. A script review alone cannot verify a film.

### Deliver

Lead with the playable MP4 link and duration. Include the SRT, shot preview and editable source or archive.
Include render commands, dependencies, schedule and reusable audio where permitted. Exclude secrets, virtual environments and unrelated drafts.
Verify the links and archive contents. Report any missing checks. Keep upload preparation separate from publication.
For YouTube, prepare the upload sheet below. For other destinations, skip it unless requested.

## Upload sheet (last step)

Save a paste-ready file beside the script and link it. Follow the project commit rules. Fill each YouTube field.

| Field | What to place | Rules |
|---|---|---|
| Video file | The final render, full quality | Name the path. If an older render was uploaded, list what it says differently. |
| Title | One line, best as a question | Max 100 characters, aim for 60. It must match the first 30 s; else change the hook or the title. No flat predictions. No financial or medical advice. Offer 3 options and recommend one. |
| Description | Hook paragraph, what the video covers, a source link, chapters, hashtags | The first 2 lines (about 150 characters) show before "more": put the hook there. Max 5,000 characters. Add "This is a thought experiment, not financial advice." for money topics. Check that the source link is live. Write in the user's voice (`ycm-harness:write-as-human`). |
| Chapters | `m:ss Title` lines inside the description | Make them with `node <this skill dir>/scripts/chapters.mjs <schedule.json> <titles.json>`. Title keys are 1-based shot positions. It exits 2 on bad input and 1 when a rule breaks: at least 3 chapters, the first at 0:00, each at least 10 s. If one rule breaks, YouTube shows no chapters. |
| Hashtags | 3 to 6 at the end of the description | The first 3 show above the title. |
| Thumbnail | 2 options; the user picks | See below. |
| Audience | "No, it's not made for kids" for adult topics | Ask the user if the topic is for children. |
| Altered content | "No" for cartoon art | "Yes" when realistic content shows a real person, place or event changed, or a made-up event a viewer could take as real. |

**Format.** A vertical video up to 3 minutes is a Short. A longer vertical video is a normal video, and the thumbnail shows at 16:9. For a Short, pick a frame as the cover in the mobile app.

**Thumbnail.**
- 1280x720 (16:9), JPG or PNG, under 2 MB.
- Max 3 big words, readable on a phone. Match the title, not the opening shot.
- Use the art style of the video: give 1 or 2 existing panels as style references.
- Keep the bottom-right corner clear, because YouTube puts the time there.
- No logos, no real people, no channel styles.
- Look at each image before you offer it, and check the size.

Codex can make them with its image tool. `--image` takes many values, so a prompt argument after it becomes an image path. Give the images comma-separated and send the prompt on stdin with `-` (tested form).

```bash
codex exec -s workspace-write --skip-git-repo-check -C <out-dir> \
  --image <ref1.webp>,<ref2.webp> - < thumb-prompt.txt
```

The prompt asks for 2 options (`thumb-a.png`, `thumb-b.png`). For each option, give the scene, the exact text and the style rules above.

**Template:**

```markdown
# <video>: YouTube upload (<date>)
Title: <recommended>  (other options: <2>, <3>)
File: <path>   Uploaded render: <which; spoken differences>
Thumbnails: <path a> (<text>), <path b> (<text>)

## Description
<hook paragraph>
<what it covers>
<disclaimer if needed>
<source link>

<chapters>

<hashtags>
```

## Checklist

- [ ] The opening establishes a situation and a reason to keep watching. The brief records both reviews and any limits.
- [ ] Every big number has a comparison, and the arithmetic is in the claims sheet.
- [ ] Every mechanism has one analogy that maps onto the real cause.
- [ ] Every turn advances the same decision. Both retellings identify the intended point or the brief explains the gap.
- [ ] One honest limit and one failed tempting idea are in the script.
- [ ] The last lines call back to the hook and end hopeful.
- [ ] Each passage builds context, advances the story or lets a consequence sink in. Earlier feedback tests still pass.
- [ ] The story covers the brief. Measured timing meets any explicit limit.
- [ ] No channel name, mascot, catchphrase or quoted line.
- [ ] Each "why" is the real cause (argument check).
- [ ] For video requests, the delivered MP4 plays with narration. Captions, preview, source and final viewer findings are available or limits are explicit.
- [ ] For YouTube, chapters pass `<this skill dir>/scripts/chapters.mjs`, the thumbnail is under 2 MB, and the upload sheet is committed.
