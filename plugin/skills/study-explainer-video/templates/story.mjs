// Template story. Copy to <project>/story.mjs and copy ../scripts/lib.mjs next to it.
// Run inside the HyperFrames project folder:  node story.mjs
// Then: check, snapshot at scene ends, render (see SKILL.md).
import { build } from "./lib.mjs";

const card = (beat, inner, { off = 0, style = "" } = {}) =>
  `<div class="card" data-beat="${beat}" data-off="${off}" style="${style}">${inner}</div>`;
const head = (kick, title) =>
  `<div class="kick" data-show="0.2">${kick}</div><div class="h" data-show="0.4">${title}</div>`;

const scenes = [
  {
    id: "s0", // unique, short, no spaces
    // One string per beat. Each beat is one spoken paragraph (2 to 6 plain sentences).
    // Write numbers and symbols as words: the voice reads "k1" and "0.362" badly.
    beats: [
      "First paragraph. State what this part answers, in full sentences.",
      "Second paragraph. Give the reason, the other choices, and what each choice costs.",
    ],
    // data-beat="N": the element appears when beat N starts. data-off="s": extra delay in seconds.
    // data-show="s": appears at s seconds with no beat. Max about 5 cards per column.
    body: `<div class="pad">${head("Part 1", "Title in plain words")}
      <div class="col sm" style="position:absolute;left:0;right:0;top:175px">
        ${card(0, `<div class="t">Full sentence that matches beat 0.</div><div class="ref">file.cpp:12</div>`)}
        ${card(1, `<div class="t amb">The alternative, and its cost.</div>`, { style: "border-color:#ffb454" })}
      </div>
    </div>`,
  },
];

build({
  out: process.cwd(),
  scenes,
  voice: { name: process.env.VOICE_NAME || "Microsoft Zira Desktop", rate: Number(process.env.VOICE_RATE ?? 0) },
});
