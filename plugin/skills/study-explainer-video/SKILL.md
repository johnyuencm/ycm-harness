---
name: study-explainer-video
description: Make a long narrated explainer video that teaches a project, paper, system or topic in full depth, for interview preparation, exam study or hand-off. Use when the user asks for a video that explains a project or topic clearly, with reasons, trade-offs and alternatives, and wants a real voice. Combines the ycm-harness:explainer format ladder with HyperFrames visuals and a local text-to-speech voice.
---

# Study explainer video

This skill makes a long, narrated, clear video. The video teaches one person who must understand a thing deeply, for example before an interview.

It joins two other skills:

- `ycm-harness:explainer`: the format ladder (text, diagram, HTML, video) and the ASD-STE100 writing rules. Read it first. This skill is its "video" step, built with HyperFrames instead of Manim.
- `hyperframes`: renders HTML to video. Read its contract before you edit scenes. Run its CLI as `node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs <command>` inside the project.

## Pilot first (required)

Never render the full video before a pilot. A full render of a long video costs a lot of time and compute, and a flaw found after it wastes both.

1. Pick 2 or 3 scenes that cover the risks: one dense layout, one with images, one with many numbers or code names. Pick one or two beats from each.
2. Build the pilot with `PILOT="s3:2,s7:2,s11:0" node story.mjs`. It writes a separate project in `../video-pilot` (about 2 minutes).
3. Run `check --json`, snapshot the end of each scene, and render with `-q draft`.
4. Verify: audio stream present, mean volume, no silence longer than the scene gaps, speech rate (words divided by seconds; aim for about 160 words per minute for technical content), layout in the pictures.
5. Send the pilot MP4 to the user. You cannot hear it: the user listens. Ask for a go-ahead before the full render when the voice is new or was changed.
6. Fix every issue in the pilot, then build and render the full video once.

Pilot findings so far: audio clips need an exact `data-duration` (floor of the file length), or the lint warns about overlapping tracks; Piper at its default speed is about 180 words per minute, too fast for dense material (`PIPER_LENGTH=1.3` gives about 160).

## The depth contract (the user's rules, do not shorten)

The user wants clear understanding, not a short video. Length is not a problem. Follow these rules.

1. **Use words, not keywords.** Do not compress an idea into a label. Write the full explanation in spoken sentences. If a term appears, define it before you use it.
2. **For every decision, say five things:** what was chosen, why, which alternatives exist, what each alternative costs, and what the chosen option gives up.
3. **Explain the underlying logic.** Say how the method works inside (what it computes, in which order, why that order). A name of a function is not an explanation.
4. **Explain every number** that appears: its unit, where it comes from, and what a bad value looks like. Use one real worked example from the source, start to finish.
5. **Say the weak points** and the failure modes yourself. Say what you did not test.
6. **Use the real source.** Read the code, the submitted report and the course material. A submitted file beats a draft. Give code references as `file:line`, and check each line number with `grep -n`. Do not state a fact that you did not check. Mark an unchecked fact as unchecked, or leave it out.
7. **Add practice questions with spoken example answers** near the end, when the video prepares someone for an interview or an exam.
8. **Authorship must be honest.** If an AI wrote part of the work, the video says so, and says what the person did themselves. Do not put claims in the person's mouth that the project files do not support.
9. **Find the contradictions** between the code, the report and the notes (a number that differs, a sign that is wrong). Put each one in the video as a question to prepare for.

ASD-STE100 still applies to the wording: short, plain sentences, one idea each, the same word for the same thing. STE limits the length of a sentence, not the length of the video. Use many short sentences.

## Steps

1. **Collect sources.** Code with line numbers, the submitted report or PDF, the plan or notes, the assignment text, and course material (lecture notes and outlines). If the notes are scanned handwriting, use only the facts that you can read, and say "the lecture notes" without exact claims.
2. **Write the story first.** Decide the scene list. A good order: the idea the whole thing depends on; the design; one scene per task or step (reasons and alternatives); the input and the setup problems; the weak points; practice questions; honest authorship. One scene = one question that it answers.
3. **Write one narration beat per spoken paragraph** (2 to 6 plain sentences, about 40 to 110 words). Put the full reasoning in the beats. Put short full-sentence cards on the screen: they support the voice, they do not repeat it word for word.
4. **Pick the voice** (see Voice). Test it before you write 5000 words.
5. **Build.** Copy `scripts/lib.mjs` into the HyperFrames project folder and `templates/story.mjs` as `story.mjs`. Run `node story.mjs`. It makes the speech, joins it per scene, measures every beat and writes `index.html`, `compositions/` and `schedule.json`. Each element appears when its beat starts (`data-beat`).
6. **Check.** Run `check --json`, then `snapshot --at <end of each scene minus 2.5 s>` (read the times from `schedule.json`) and read the contact sheets. The audit does not catch a card that runs past the bottom or two cards that overlap. Look at the pictures. Fix, then check again.
7. **Render** in the background (`render -o <path>.mp4`). Expect about half of the video length for 1080p30. Do not poll.
8. **Verify the file:** `ffprobe` shows an audio stream and the expected length. `ffmpeg -af volumedetect` shows a mean volume near -23 dB and a max below 0 dB. You cannot hear it. Say so in the report.
9. **Deliver.** Give the path, the length, the voice, the chapter times (from `schedule.json`), and what you did not verify. Show the open questions that you found (rule 9).
10. **Record.** In a git project, commit the source and a short run record (`docs/reviews/`). Do not commit `voice/` and `assets/voice/` (add them to `.gitignore`; `node story.mjs` makes them again). Decide about the MP4 by size and by whether the repo has a remote.

## Voice

Order of choice (the builder uses ElevenLabs if its key is set, else Edge if `EDGE_VOICE` is set, else Piper, else the OS voice):

1. **Piper** (free, local, the better choice for a long video). Set `PIPER_MODEL` (path to the `.onnx` voice) and either `PIPER_PY` (python.exe of a venv with `piper-tts`; runs `python -m piper`) or have `piper` on PATH. `PIPER_LENGTH` sets the speed (above 1 is slower; default in the builder is 1.15, use 1.3 for dense material). Installing needs downloads: ask the user first, and name the package, the file, the source and the size. Typical setup: a venv such as `~/.venvs/piper` (`pip install piper-tts`), and a voice such as `~/.venvs/piper-voices/en_US-lessac-medium.onnx` (63 MB, from Hugging Face rhasspy/piper-voices, fetched with `python -m piper.download_voices en_US-lessac-medium --data-dir <dir>`). Record the real paths for this machine in the machine journal, not in this skill.
2. **Edge neural voices** (free, natural, unofficial; needs internet; the text goes to Microsoft, so tell the user). `pip install edge-tts` in a venv. Set `EDGE_VOICE` (for example `en-US-BrianNeural`), `EDGE_BIN` (path to `edge-tts.exe`) and `EDGE_RATE` (`-12%` gives about 163 words per minute for dense material). List voices with `edge-tts --list-voices`. Always make 4 or 5 samples of one real paragraph and let the user pick: in one pilot, Piper `lessac` at a slowed length scale sounded odd, and the user chose Edge `en-US-BrianNeural`.
3. **The OS voice.** Windows SAPI (Zira, David), macOS `say`, Linux `espeak-ng`. Free, no install, robotic. Select with `VOICE_NAME` and `VOICE_RATE` (SAPI rate −10 to 10, 0 is normal, about 155 words per minute).
4. **A paid or online voice** (ElevenLabs and others) only when the user says yes to the cost or to sending the text out. Never print a key.

Writing for a synthetic voice:

- Write numbers and symbols as words ("eight hundred ninety eight", "k one", "minus zero point zero nine"). The voice reads digits and names badly.
- Spell code names as words ("find chessboard corners", "ar dot cpp").
- Keep each beat under about 110 words, so that a card can appear with the idea.

Say in the report which voice you used, that it is robotic if it is, and how to upgrade it. Make a quality upgrade a question for the user, not a silent choice.

## Layout rules that avoid rework

- Canvas 1920 × 1080. Keep content inside the padded box (`.pad`).
- At most 5 cards in one column. Use `class="col sm"` for dense columns (smaller type).
- Card text is a full sentence plus a code reference in `.ref`. Use `.amb` for a warning or an alternative, `.good` and `.bad` for outcomes.
- Absolute positions inside `.pad` are relative to the box, not to the previous element. Check the pictures.
- Put real screenshots from the project on the screen when they exist (`assets/`), with a caption that says what to look at.

## Pitfalls seen before

- Git Bash `/tmp` is not the same folder as the `/tmp` that Windows Python sees. Write temporary files into the session scratchpad.
- Windows Python reads files as cp1252 by default. Open JSON with `encoding="utf-8"`.
- Node on Windows needs `file:///C:/...` for an absolute `import`.
- Do not give `<audio>` a `data-duration` that is longer than the file: the check warns.
- The HyperFrames skill asks to send a usage note. Do not send it unless the user agrees.
- A submitted report can differ from its draft (numbers, claims). Always read the submitted one.
- Generated line numbers go stale when the code changes. State the date in the video notes.

## Report format (end of the turn)

Give: the MP4 path, length, voice, the chapter list with times, what you checked (frames, audio levels), what you could not check (listening), the open questions that you found, and the one decision for the user (for example a better voice).
