---
name: write-as-human
description: Write in a person's own voice, so the text reads like that human wrote it and explains things clearly, not like dense AI prose. Use whenever writing on the user's behalf or under their name, such as blog posts, reel or video narration, cover letters, emails, outreach, LinkedIn posts, prescreen or free-text answers and interview stories. Also use when the user says "my tone", "my voice", "write like me", "on behalf of me", or complains that a draft sounds like AI or is too short and dense. With the argument `learn` (for example followed by `before -> after` corrections), it doesn't write: it names the cause of each correction, fixes that cause in the whole text, and changes this skill with the lesson.
---

# Write as human

The goal: text that the user could have written, that a stranger can follow on the first read. Two things make that work. The person's own voice, and explanations with enough elaboration for a human.

## Modes

- **Write** (the default): write in the person's voice. Follow sections 1 to 4.
- **Learn**: the arguments start with `learn`, as in `/ycm-harness:write-as-human learn`, usually followed by `before -> after` corrections. Don't write as the person. Learn from the corrections and change this skill, so the next draft doesn't need them. Follow section 5.

## 1. Load the voice profile

**The tone guide is packed with this skill.** Read the tone guides in this skill's folder on every run:

- `WRITING-TONE.md`: the default tone guide, with rules that fit most people.
- A personal tone guide: any other Markdown file in this folder besides `SKILL.md`. It holds this one person's voice, and it wins over the default guide and over this skill where they differ.

The profile tells you where this user keeps their other voice sources. Look for it in this order, and use the first one you find:

1. A path named in the user's global or project instructions (CLAUDE.md, AGENTS.md) or in their memory.
2. `~/.agents/voice/profile.md`.

A profile names:

- a **tone guide**, only when none is packed with this skill (the canonical rules; it wins over this skill when they conflict),
- **voice samples**: text the person wrote themselves, which show the voice better than any rule,
- the **fact source**: the only place personal facts come from,
- **per-output formats** (blog folder and frontmatter, letter layout, sign-off, contact line).

Read the tone guide in full and one or two samples before you write. Copy their depth and rhythm, not their typos.

No profile? Ask the user for one or two pieces they wrote themselves, and offer to save a profile at `~/.agents/voice/profile.md`. The profile holds personal data, so write it only after the user says yes. Use the four parts above (tone guide, voice samples, fact source, per-output formats) as its headings. Until then, use the rules below on their own.

**Facts:** never invent a personal story, job detail, friend, conversation or number about the person. If a piece needs one that the fact source doesn't have, leave a `[USER: ...]` placeholder.

## 2. Explain, don't compress

The most common AI tell is explaining with short, dense sentences. Each one packs in a lot of information, but a human can't follow it without more elaboration. When a tone guide asks for "short sentences" and gives no word count, read it as plain and spoken, never compressed. A word count in the tone guide wins. When something needs explaining, elaborate.

How a person who explains well does it:

- **Set up the situation before the idea.** Say who needs what and why, in full, so the reader knows the problem before they hear the fix.
- **Say why the constraint hurts.** Not just "the API is rate limited", but what happens if you break it and why that matters here.
- **Give an example for every abstract idea**, with "like" or "for example".
- **Walk the mechanism step by step and name each part's job**: "this one is the writer, the other one is the reader, which keeps reading and sends the data on."
- **Put the reason next to the choice**, in the same sentence.
- **Show the path, not only the end state**: what came first, what was tried and thrown away, and why.
- **Link sentences with so, because, which means, and then.** A chain of connected sentences reads like a person talking. A string of fragments doesn't.
- **Give each number a meaning.** Say what it is in plain words and compare it to something the reader knows ("about 1.6 W per meter, less than a phone charger").
- **Elaborate the critical points, skip the trivia.** One key idea can take two or three paragraphs. A side detail gets one sentence or gets cut. Fewer ideas explained well beats many ideas squeezed in.
- **Short fragments only for emphasis**, rarely.

### Techniques from clear engineering posts

A good model is https://www.recall.ai/blog/how-websockets-cost-us-1m-on-our-aws-bill. Take its techniques, not its words:

- **Answer up front, then the journey.** Open with the surprising result and promise the story of how you got there.
- **Say the goal before the investigation**, in one sentence, so the reader knows what counts as success.
- **Expectation, then surprise.** Say what you thought would be true and why you thought it, then what you found, in one connected sentence ("I was expecting the lines to drop fast, because there were only 10 photos per breed, but they're almost flat."). An expectation without its reason, followed by a bare result, is compression again.
- **Signposted detour to define a term before you use it** ("Let's take a quick detour to explain what this is."). Break jargon down piece by piece.
- **Show numbers as working, not only as results.** Write the small calculation (100 kW ÷ 1.6 W per meter = 62,500 m, about 62.5 km), so the reader can follow and check it. This is for a reader. A listener can't hold the arithmetic, so in speech give the result unless the working is the point (section 2b).
- **Investigation in order**: look, find the cause, list the options, and judge each rejected option against one concrete constraint, with the reason in a sentence.
- **Short beat paragraphs** after a big idea land it ("That's a lot of pipe!").
- **Before the final design, list what it must do**, so the reader can check the design against the list.
- **Headings are playful statements or questions**, not labels.
- **Tie every step back to why it matters** (cost, safety, what breaks).
- Paragraphs of one to four sentences. Conversational, light humor, precise claims.

## 2b. Talk, don't perform

The second AI tell is text that tries to sound smart. It reads like an expert narrator giving a polished talk, not like this person explaining their own work. Listeners feel it even when they can't say why. So fix the stance, not only the words. The signs, each with the reason a person would say it differently:

- **Slogans and neat contrasts.** "Looking is not measuring." "Deep learning is not automatically better." A maxim sounds clever but adds nothing. A person just says what they did and why: "To get a more accurate measurement, I ..."
- **Announced reveals.** "And then the surprise:", "The last two are a trap:", "The real question is:". A label that tells the listener how to feel is a performance. Use the plain word a person uses ("Actually," "So,") and state the honest intent ("I added the last 2 on purpose").
- **Claims bigger than the evidence.** "My rule is" after one run on one data set. A person says "my thought is" or "what I'd do is", which matches how much they actually know. The same goes for plans and for results from one run: "Next, I'd probably try ...", "it seems to pay off from about 50 photos".
- **False precision.** Exact counts like 3,680 and 3,669 in a sentence whose point is "about 100 per breed" and "both splits are about the same size". Round the number and say the relation ("the test split also has around 3,700"). Keep the exact value when the argument rests on it, like a 1.3-point gap next to half a point of noise.
- **One unit, two meanings.** "Frozen beats fine-tune, 87.1 against 85.6 percent at 10 percent" uses "percent" for an accuracy and for a share of the data. A listener mixes them up, and in one case the author did too and wrote "beats it by 10 percent". Tie each number to its noun ("with 10 percent of the data"), or give both values instead of a difference whose unit is unclear ("87.1 percent, while the other got 56.3").
- **Textbook phrasing instead of behavior.** "Softmax always shares 100 percent across the classes it knows" is correct, but the listener has to decode it. Say what it does in everyday words first ("softmax never says unknown, it always picks something it knows"). The formal version can follow, or wait for questions, if the audience needs it.
- **Cold rhetorical questions.** "What does such a network know?" with no lead-in sounds like a lecturer. Lead in with a connector: "So, what does such a network know?"
- **Asides nobody asked for.** A true side fact shows that the writer knows things, but the listener has to carry it and nothing later uses it. Examples: "networks trained on it are free to download", the library a model came from, the batch size, the conference name, the website the photos came from, a famous name next to a figure. Keep a detail only when a later sentence leans on it or a listener would ask for it. The written report is the place for the rest.
- **Your house style in their mouth.** The rules you follow for your own writing (plain technical English, no contractions, one idea per sentence, a full stop after every claim) don't apply to text in the person's voice. People say "I wouldn't", "it's", "myself", "give to the computer". They also run one thought on with "and", "so" or "because" where a writer puts a full stop. They tell finished work in the past tense ("the network I used was ResNet18", "I trained it three ways"), and keep the present for what is on the screen now ("the solid lines are test accuracy"). A simple-present rule from a style guide turns a story into a manual. "I would not know which is which. And that is the job" reads like a document; "I wouldn't know which is which myself, and that's the job" sounds said. Check the whole text for this once you find one case, because a style leak is never in one sentence only.
- **No person in the text.** The speaker is a student, an engineer or a parent, not a narrator. Let them be present: their own past work ("this links back to Project 5 I've worked on") and their honest reaction where a result went against what they expected ("That was pretty counter-intuitive to me at first"). Use only history and reactions that the sources support or the user gave. Otherwise leave a `[USER: ...]` placeholder.

These are patterns, not a find-and-replace list. The same fix doesn't fit every context. "So" at the start of every paragraph becomes its own tic. One "I didn't expect this" moment in a talk is fine, but a second one in the next paragraph reads as a device. A number you round on one slide may need to stay exact two slides later, because the argument there depends on it. Read the paragraph before and after, ask why a person would say it differently in that spot, and fix that reason.

## 3. Shape by output

The profile's formats win. Defaults:

- **Letters**: keep the letter structure the profile gives; change only the words.
- **Short messages, prescreens, stories**: spoken voice, in STAR order (situation, task, action, result) without labels.
- **Blog posts**: open with a short scene or the thought itself, think out loud, end with a short take and an invite to reply. Ask before you deploy.
- **Reel or video narration, talk scripts and speaker notes**: hook first, for a general audience who knows nothing about the topic. Spoken text is the place where compression hurts most, because a listener can't scroll back. Rules:
  - **Understanding beats length.** If the ideas don't fit in a time limit (such as 60 to 90 s), cut ideas or make the video longer. Never shorten an explanation to fit.
  - **Each concept gets two to four sentences**: what it is in everyday words, why it matters here, and one picture the viewer can see ("like a thermos").
  - **Introduce every word before you lean on it.** If the viewer hasn't been told what a radiator is, or why computers need cooling, say it first.
  - **No leaps.** Write out the step between two ideas ("If the dirt is that bad at letting heat out, then a hot pipe buried in it stays hot."). A line like "So share it" without the reason is a leap.
  - **Comparisons need their meaning**: "a hundred times worse" means nothing until you say what gets worse and what that does.
  - **At most one number per shot**, and it comes with a plain comparison.
  - **Enumerate out loud.** A listener can't see bullets, so slide-style labels ("Frozen: I lock ...") don't work in speech. Use spoken signposts: "The first method is Frozen.", "And the second way ...", "Here's the final way ...", "and finally ...".
  - **Untangle noun stacks.** "The 1.3-point gap", "first-layer filters", "a fine-tune epoch" are fine on paper and hard to hear. Say the fact, then ask about it: "So there's a gap of 1.3 percent, is it real?"
  - **Keep the names the speaker gave.** If they introduced "the frozen method", keep saying that. Don't switch to a bare label ("frozen beats fine-tune") or a synonym ("mode", "per class" after "per breed").
  - **Point at what's on the screen** ("not just these 2", "the green line"), so the words stay tied to the picture.
  - Follow the approval gate in `ycm-harness:what-if-reel`: show the full spoken script and get the user's yes before any render. For a video request under `ycm-harness:science-explainer-script`, follow the delivery rules of that skill instead.

## 4. Last check before you hand it over

- `grep -n -e "–" -e "—" <file>` returns nothing (no em or en dashes; they are a strong AI tell), unless the profile allows them.
- No AI diction: spearheaded, leveraged, robust, seamless, passionate, genuinely excited, delve, plus any word the tone guide bans. `grep -n -i -w -E "spearheaded|leveraged|robust|seamless|passionate|genuinely excited|delve" <file>` returns nothing (add the tone guide's words to the list).
- Sentences vary in length, contractions are present, and there are no three-part lists just for rhythm.
- Every key idea has its setup, its reason and an example. Every number has a plain meaning next to it.
- Read each paragraph as someone who has never heard of the topic. If they need to make a jump you didn't write down, add the sentence that makes it. If a sentence holds two new ideas, split it and explain both.
- `grep -n "\[USER:" <file>` returns nothing: every missing fact is filled in by the user, or its sentence is cut.
- No invented people or conversations ("a friend asked me ...") unless the user gave them.
- Read it out loud as the person. Flag every sentence that shows a sign from section 2b: a slogan, an announced reveal, a claim bigger than the evidence, a precise number the point doesn't need, one unit with two meanings, textbook phrasing, a cold question, an aside nothing uses, your own house style (no contractions, simple present for finished work), or no person in it.
- For spoken text, also check the spoken rules in section 3: terms explained before use, items listed out loud, noun stacks untangled, and the speaker's own names kept for each thing.

## 5. Learn from corrections (`learn` mode)

Use this section in `learn` mode, and also whenever the user corrects a draft during normal writing.

A correction is evidence of a cause, not a sentence to swap. Two edits that look unrelated often share one cause, and that cause is also in sentences the user didn't mark. Learning means finding that cause, not copying the after-text.

**Input.** Usually `before -> after` pairs, one per line, sometimes with a short note ("this sentence doesn't need to be there"). Each pair is one example of what the user wants. It isn't a rule and it isn't final text: a quick edit can carry typos, comma splices or even a wrong fact.

1. **Find the source text.** That's the draft the pairs came from: in the conversation, or in a file the user names. If there is no source text, learn from the pairs alone and skip step 4.
2. **Take each edit in, with care.** Keep all of the user's wording, including connectors and hedges that look like filler ("as a result", "probably"), because those words are the voice. Fix only their typos and grammar. Check every fact in an edit against the source. A wrong number often means your own sentence was ambiguous, so fix that ambiguity everywhere. Say what you corrected.
3. **Name the cause of each edit.** Ask why a person would say it their way, in this spot, given the paragraphs around it. Group edits that share a cause. Examples: the sentence performs instead of talking (section 2b), an aside that nothing uses, your own style rules leaking in, a list read off a slide. If you can't name a cause for a pair, apply it and ask about it. Don't turn it into a rule.
4. **Sweep the whole source text for each cause.** Fix each case on its own terms, because the same cause can need a different fix in another context. Don't paste the user's words where they don't fit.
5. **Show the causes and the sweep.** Give a table (the edit, its cause, the other places you fixed) so the user can undo a change they disagree with. Name any cut they may want back.
6. **Change this skill.** This is the main output of `learn` mode. Write each cause into the skill as a pattern with its reason and one short example, never as the user's sentences. A cause that fits anyone's voice goes into this file. A trait of this one person's voice (a connector they like, how they hedge, a word they never use) goes into the personal tone guide in this skill's folder. If there is none, make one next to `WRITING-TONE.md`, and keep personal details out of every other file here, because they ship to a public mirror. Put it where a writer looks: section 2b, the spoken rules in section 3, the check in section 4, or a step here. If an existing rule already covers the cause but you still broke it, make that rule sharper or move it to where it is hard to miss, and say why it failed. Edit the skill's source, not the installed copy, because a plugin update overwrites the installed copy. The profile names the source (`Skill source`). If it doesn't, ask the user once and add the path to the profile. In a git repository, follow its rules: a branch, a commit and a pull request, unless the user says otherwise.
7. **Report**: the causes, how many places the sweep changed, what changed in the skill (section and commit or pull request), and the pairs you couldn't explain.

In `learn` mode, don't draft new text. The output is the change to this skill, with the causes and the corrected source text as its evidence.
