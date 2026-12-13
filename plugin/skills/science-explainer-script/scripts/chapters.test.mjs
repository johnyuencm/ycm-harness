import assert from "node:assert/strict";
import test from "node:test";
import { chapters, stamp } from "./chapters.mjs";

const schedule = [
  { start: 0.05, end: 7.3 },
  { start: 7.6, end: 31.0 },
  { start: 31.2, end: 60.0 },
  { start: 60.4, end: 75.0 },
  { start: 75.2, end: 216.7 },
];

test("chapters: shot 1 becomes 0:00 and times are m:ss", () => {
  const { lines, errors } = chapters(schedule, { 1: "Start", 3: "Middle", 5: "End" });
  assert.deepEqual(errors, []);
  assert.deepEqual(lines, ["0:00 Start", "0:31 Middle", "1:15 End"]);
});

test("chapters: too few, too short, and no 0:00 are errors", () => {
  assert.match(chapters(schedule, { 1: "A", 5: "B" }).errors.join("\n"), /at least 3 chapters/);
  assert.match(chapters(schedule, { 1: "A", 2: "B", 3: "C" }).errors.join("\n"), /"A" is 7\.\d s/);
  assert.match(chapters(schedule, { 2: "A", 3: "B", 5: "C" }).errors.join("\n"), /must start at 0:00/);
});

test("chapters: an empty title is an error", () => {
  assert.match(chapters(schedule, { 1: "A", 3: " ", 5: "C" }).errors.join("\n"), /at 0:31 has no title/);
});

test("chapters: an unknown shot number throws", () => {
  assert.throws(() => chapters(schedule, { 1: "A", 9: "B" }), /shot 9 is not in the schedule/);
});

test("stamp: hours appear only past one hour", () => {
  assert.equal(stamp(59.9), "0:59");
  assert.equal(stamp(3725), "1:02:05");
});
