---
name: science-explainer-script
description: Make an animated science explainer video for YouTube (long-form or short) end to end - a narrated script with a calm curious narrator, "you" in the scene, big numbers turned into familiar things, one analogy per mechanism, "But" turns, honest limits and a hopeful close, with [VISUAL] notes and a claims sheet; then the render; then an upload sheet that says what to place in each YouTube field (title, description, chapters, thumbnail). Use when the user asks for an explainer video or its script, a what-if science video, a "Kurzgesagt-style" or "in a nutshell" style video, to rewrite a reel script as a long video, or for a YouTube title, description, chapters or thumbnail.
---

# Science explainer video

Make a video that a curious viewer can follow by ear alone, while the art carries scale, motion and the jokes. The core is the script: get the argument and the style right first. The render and the upload sheet come after the user approves the script. The style learns from the genre of fully drawn science explainers. Never name, quote or copy any channel in the output: no channel name, mascots, catchphrases, logo or sign-off.

Full evidence, sources and more examples: `references/style-research.md`. Read it the first time in a session.

## Workflow

0. **Brainstorm in, story out.** When the user gives a brainstorm or chat, treat it as raw material, not a list to cover. Extract only: the most interesting points, the questions raised and their answers, surprising conclusions and results, and thought experiments. Build the acts around those questions and answers.
1. **Question, not topic.** Write the one question the video answers, as a viewer would ask it ("How do you cool a computer on the Moon?"). If the user gave ideas, sort them: keep the ones that serve that question and hold up; drop the rest. Do not use every idea just because the user mentioned it. Never mention a silly idea, not even to debunk it, unless viewers commonly believe it (a myth worth one line). Use no childish analogy (bicycle pumps, toys); pick an everyday machine the viewer respects, such as a fridge or a car heater.
2. **Facts first.** List each claim with its number and source or calculation. Check every number and every scale comparison with arithmetic before you write it. Note each simplification you choose.
3. **Act map.** Pick a length (150 words per minute) and map the acts (below). Each act gets one job and ends on a turn.
4. **Draft** in the voice rules. Write full natural sentences that explain; do not compress ideas into slogans.
5. **[VISUAL] note** under each paragraph: the metaphor to draw, the scale object, any number shown on screen.
6. **Self-check** with the checklist. Then give the script to the user for approval before any voice or video spend (the approval gate in `ycm-harness:what-if-reel`: save the file and note the approval at its top).
7. **Make the video** (below) after the approval.
8. **Upload sheet** (last section) after the final render. The user uploads; you tell them what to place in each field.

## Structure

Hook, promise, simple model, "But", fix, bigger "But", best answer, honest limit, wide hopeful close.

| Act | 5 min (~750 words) | 10 min (~1,500 words) | Job |
|---|---|---|---|
| Hook + promise | 0:00-0:30 | 0:00-0:45 | Scene, paradox or what-if with a clock; stakes; what we will figure out |
| Simple model | 0:30-1:30 | 0:45-2:30 | The one mechanism the viewer needs; one analogy |
| First fix + "But" | 1:30-2:30 | 2:30-4:00 | Obvious solution; why not enough; scale comparison |
| Better fix + bigger "But" | 2:30-3:40 | 4:00-5:45 | Clever solution; its cost |
| Best answer + honest limit | 3:40-4:30 | 6:30-9:15 | Combine; what it cannot do and why; a tempting idea that fails |
| Close | 4:30-5:00 | 9:15-10:00 | Callback to the hook image; zoom out; hopeful last line |

This act map is for videos of 5 min or more. For a short (under 3 min), write with the story structure of `ycm-harness:what-if-reel`, and keep the voice rules and devices below.

## Voice rules

- Talk to one person. Put "you" inside the scene. Use "we" for humanity. Use "I" only for a joke.
- Mostly short sentences (8-18 words); after every few, one longer sentence that explains the cause.
- Concrete verbs and bodily images for processes: heat "piles up", a panel "glows it away".
- One technical term per idea. Define it at once, then always use the same word.
- Calm and optimistic. Never shout, sell or panic.
- Hedge in one word: "probably", "most scientists think", "in theory".

## Devices

- **Hook:** open on a scene, a paradox or a what-if with a deadline. Never a definition, never "In this video". Stakes and promise within 30 s.
- **Scale:** never leave a big number bare. Turn it into a familiar object, place or time. If it is beyond intuition, say so and switch to an image.
- **Analogy:** one everyday analogy per mechanism, and it must map onto the real cause. Say where it breaks when the break matters.
- **Turns:** open each act with the question the viewer now has, and answer it. End each act with "But" and raise the stakes 2-3 times. Use spoken signposts at seams: "Let's zoom in", "Now the hard part", "Back to...".
- **Humour:** dry understatement after a big fact, about once a minute. Never in the sentence that carries the key mechanism. Never about real victims.
- **Honesty:** say the simplification out loud once. Keep "we know", "we think" and "we guess" apart. Show why a tempting idea fails; it is often the best "But".
- **Ending:** call back to the hook image, zoom out, end on agency or wonder. Keep any sign-off separate from the last story line.

## Argument check

A wrong reason hurts more than a missing one, because viewers repeat it. For each "why" in the script:

- Name the real cause. Test it: if this reason were false, would the conclusion change? If not, it is a side point. Cut it or move it.
- Do not argue against a property that never mattered. Example: "gold is useless on Mars" proves nothing, because gold was never valued for its use. Its value is an agreement that it is rare, which makes it a reserve. The real point is what breaks that agreement.
- When the user corrects an argument, fix it in every place: the script, the source post, sibling posts and each shot.

## Characters (when the video uses them)

The genre uses one narrator. When the user wants characters, keep the narrator for every explanation and give characters short lines: the viewer's question, a reaction, a joke, a "But". A character line never carries a mechanism the viewer must learn.

## Output format

```markdown
# <Title> (draft <date>, awaiting approval)
Question: <one line>. Length: <min> min, <words> words. Cast: NARRATOR (+ characters).

## 1. <Act name>
NARRATOR: <text>
MAYA: <text>
[VISUAL] <what to draw; scale object; on-screen numbers>

## Claims sheet
| Claim | Number | Source or calculation |
## Simplifications made
## Cut on purpose (only ideas a viewer would expect; never list silly ones)
```

## Make the video

Pick the builder by shape. Do not build a new one.

| Video | Builder |
|---|---|
| Vertical, short, characters and captions | `ycm-harness:what-if-reel` |
| Landscape, long, teaching depth | `ycm-harness:study-explainer-video` |

Both render HTML with the `hyperframes` skill.

- Turn each [VISUAL] note into one shot. Reuse the art helpers of the project.
- Voice: use the free voice first. Use a paid voice only after the user approves the cost.
- Run the builder's check. Then look at the end frame of every new or changed shot. Fix text that runs past its box and labels that touch the captions.
- A one-word script change still needs a new render. Record which render the user already uploaded, and the spoken differences from the final one.
- Get a fresh-context review of the facts and the argument before you publish. Fix what it finds, then render again.

## Upload sheet (last step)

Write a paste-ready file next to the script, for example `<script>-youtube.md`, and commit it. Give the same text in chat. Fill each YouTube field:

| Field | What to place | Rules |
|---|---|---|
| Video file | The final render, full quality | Name the path. If an older render was uploaded, list what it says differently. |
| Title | One line, best as a question | Max 100 characters, aim for 60. It must match the first 30 s; else change the hook or the title. No flat predictions. No financial or medical advice. Offer 3 options and recommend one. |
| Description | Hook paragraph, what the video covers, a source link, chapters, hashtags | The first 2 lines (about 150 characters) show before "more": put the hook there. Max 5,000 characters. Add "This is a thought experiment, not financial advice." for money topics. Check that the source link is live. Write in the user's voice (`ycm-harness:write-as-human`). |
| Chapters | `m:ss Title` lines inside the description | Make them with `node scripts/chapters.mjs <schedule.json> <titles.json>`. It exits 1 when a rule breaks: at least 3 chapters, the first at 0:00, each at least 10 s. If one rule breaks, YouTube shows no chapters. |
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

- [ ] The hook is a scene, paradox or clock, and the promise lands by 30 s.
- [ ] Every big number has a comparison, and the arithmetic is in the claims sheet.
- [ ] Every mechanism has one analogy that maps onto the real cause.
- [ ] Each act ends on a turn; stakes rise at least twice.
- [ ] One honest limit and one failed tempting idea are in the script.
- [ ] The last lines call back to the hook and end hopeful.
- [ ] No sentence that neither moves the story nor sets up a visual.
- [ ] Word count fits the length at 150 words per minute.
- [ ] No channel name, mascot, catchphrase or quoted line.
- [ ] Each "why" is the real cause (argument check).
- [ ] After the render: chapters pass `scripts/chapters.mjs`, the thumbnail is under 2 MB, and the upload sheet is committed.
