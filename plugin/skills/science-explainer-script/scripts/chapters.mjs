#!/usr/bin/env node
// Make YouTube chapter lines from a video's shot schedule, and check YouTube's chapter rules.
// Usage: node chapters.mjs <schedule.json> <titles.json>
//   schedule.json: [{ "start": 0.05, "end": 7.3, ... }, ...]  (what-if-reel shots or study-explainer-video scenes)
//   titles.json:   { "1": "Opening title", "4": "Next part", ... }  (1-based shot number -> chapter title)
// Prints one "m:ss Title" line per chapter. Exits 1 when a rule breaks: then YouTube shows no chapters.
import fs from "node:fs";
import { realpathSync as entryRealpath } from "node:fs";
import { fileURLToPath as entryFileURL } from "node:url";

const MIN_CHAPTERS = 3;
const MIN_SECONDS = 10;

export const stamp = (sec) => {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

export function chapters(schedule, titles) {
  const shots = [...schedule].sort((a, b) => a.start - b.start);
  const end = Math.max(...shots.map((s) => s.end ?? s.start));
  const list = Object.entries(titles)
    .map(([n, title]) => {
      const shot = shots[Number(n) - 1];
      if (!shot) throw new Error(`shot ${n} is not in the schedule (it has ${shots.length} shots)`);
      return { start: shot.start, title: String(title).trim() };
    })
    .sort((a, b) => a.start - b.start);
  const errors = [];
  if (list.length < MIN_CHAPTERS) errors.push(`YouTube needs at least ${MIN_CHAPTERS} chapters, got ${list.length}`);
  if (list.length && list[0].start >= 1) errors.push("the first chapter must start at 0:00: give a title for shot 1");
  if (list.length) list[0].start = 0; // shot 1 starts a few ms in; YouTube wants exactly 0:00
  list.forEach((c, k) => {
    const next = k + 1 < list.length ? list[k + 1].start : end;
    if (next - c.start < MIN_SECONDS) errors.push(`chapter "${c.title}" is ${(next - c.start).toFixed(1)} s; YouTube needs at least ${MIN_SECONDS} s`);
    if (!c.title) errors.push(`chapter at ${stamp(c.start)} has no title`);
  });
  return { lines: list.map((c) => `${stamp(c.start)} ${c.title}`), errors };
}

// entry rule: keep this block the same in every skill copy (tests/plugin-hook.test.ts compares them, issue 313).
// plugin/scripts/harness-cli-path.mjs holds the same rule as isMainModule and scriptArgs; a skill folder can ship alone.
// Node names the entry code of a stdin or eval run `file:///<cwd>/[evalN]`: test that name, not a realpath failure
// (a data: URL import also fails realpath). A file run compares real paths: argv[1] keeps a symlink or the drive-letter
// case. import.meta.main is a second signal only (Node 20 does not set it). `node - args` keeps "-" in argv[1];
// `node -e <text> args` puts the first argument there, also a "-": an eval flag in execArgv tells the two apart.
const evalRun = /^file:.*\/\[eval\d*\]$/.test(import.meta.url);
const isDirectRun = (() => {
  if (evalRun) return true;
  try {
    if (entryRealpath.native(process.argv[1]) === entryRealpath.native(entryFileURL(import.meta.url))) return true;
  } catch {
    // argv[1] names no file, or there is no argv[1].
  }
  return import.meta.main === true;
})();
const entryArgs = process.argv.slice(evalRun && (process.argv[1] !== "-" || process.execArgv.some((a) => /^(?:-[a-zA-Z]*[ep]|--eval|--print)(?:=|$)/.test(a))) ? 1 : 2);
// entry rule end
if (isDirectRun) {
  const [schedulePath, titlesPath] = entryArgs;
  if (!schedulePath || !titlesPath) {
    console.error("usage: node chapters.mjs <schedule.json> <titles.json>");
    process.exit(2);
  }
  const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
  const { lines, errors } = chapters(read(schedulePath), read(titlesPath));
  console.log(lines.join("\n"));
  for (const e of errors) console.error(`error: ${e}`);
  process.exit(errors.length ? 1 : 0);
}
