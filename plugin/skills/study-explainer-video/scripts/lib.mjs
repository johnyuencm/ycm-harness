// Generic builder for narrated HyperFrames explainer videos.
// A story file gives scenes. Each scene has beats (narration lines) and HTML whose
// elements carry data-beat="N" (and optional data-off="seconds"). The builder:
//   1. makes one WAV per beat (local voice, cached by text),
//   2. joins the beats of a scene into one WAV and measures every beat start,
//   3. writes each scene file so that every element appears when its beat starts,
//   4. writes index.html with the scene hosts and one <audio> per scene.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const GAP = 0.55; // seconds of silence between beats
const LEAD = 0.5; // silence before the first beat
const TAIL = 1.6; // silence after the last beat

export const BASE_CSS = `
#root{position:absolute;inset:0;background:#0e1116;color:#f3f1ea;font-family:'Inter',sans-serif;overflow:hidden}
#root *{box-sizing:border-box}
.pad{position:absolute;left:110px;right:110px;top:70px;bottom:70px}
.kick{font-family:'JetBrains Mono',monospace;font-size:28px;color:#ffb454;letter-spacing:.04em;text-transform:uppercase}
.h{font-size:64px;font-weight:900;letter-spacing:-.02em;line-height:1.05;margin-top:10px}
.mono{font-family:'JetBrains Mono',monospace}
.ref{font-family:'JetBrains Mono',monospace;font-size:23px;color:#5ad1e6;margin-top:6px}
.card{background:#171c24;border:2px solid #2a3340;border-radius:18px;padding:20px 28px}
.card b{color:#ffb454;font-weight:700}
.t{font-size:32px;line-height:1.3}
.s{font-size:27px;line-height:1.32;color:#b9c0cc}
.good{color:#6fe3a0}.bad{color:#ff7a7a}.amb{color:#ffb454}.cy{color:#5ad1e6}
.col{display:flex;flex-direction:column;gap:16px}
.sm .t{font-size:28px}.sm .s{font-size:23px}.sm .ref{font-size:20px}.sm .card{padding:14px 24px}
img.shot{border-radius:14px;border:2px solid #2a3340;display:block}
`;

// ---------- voice ----------
function sapiScript() {
  return `
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($env:NARRATE_VOICE) { $s.SelectVoice($env:NARRATE_VOICE) }
$s.Rate = [int]$env:NARRATE_RATE
$s.SetOutputToWaveFile($env:NARRATE_OUT)
$s.Speak($env:NARRATE_TEXT)
$s.Dispose()
`;
}

function makeSpeech(text, file, voice) {
  const env = { ...process.env, NARRATE_OUT: path.resolve(file), NARRATE_TEXT: text, NARRATE_VOICE: voice.name || "", NARRATE_RATE: String(voice.rate ?? -1) };
  if (process.env.ELEVENLABS_API_KEY) {
    // Paid online voice. Only with the user's approval of the cost. The key is read from the environment
    // and goes to curl through a header file, so it never appears in a command line or a log.
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
    const hdr = path.join(path.dirname(file), "_eleven.hdr");
    fs.writeFileSync(hdr, `xi-api-key: ${process.env.ELEVENLABS_API_KEY}
Content-Type: application/json
`);
    try {
      const raw = execFileSync("curl", ["-sS", "--fail-with-body", "-X", "POST", "-H", `@${hdr}`,
        "-d", JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2" }),
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=pcm_22050`], { maxBuffer: 1 << 28 });
      writeWav(file, { channels: 1, rate: 22050, bits: 16 }, raw); // pcm_22050 = raw 16-bit mono
    } finally { fs.rmSync(hdr, { force: true }); }
  } else if (process.env.EDGE_VOICE) {
    // Free online Microsoft neural voice (unofficial service; the text is sent to Microsoft).
    // EDGE_BIN = path to the edge-tts command (venv); EDGE_RATE like "-5%".
    const txt = file.replace(/\.wav$/, ".txt"), mp3 = file.replace(/\.wav$/, ".mp3");
    fs.writeFileSync(txt, text);
    let ok = false, err;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try {
        execFileSync(process.env.EDGE_BIN || "edge-tts", ["--voice", process.env.EDGE_VOICE, `--rate=${process.env.EDGE_RATE || "-5%"}`, "--file", txt, "--write-media", mp3], { stdio: "pipe" });
        ok = true;
      } catch (e) { err = e; }
    }
    if (!ok) throw err;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", file]);
    fs.rmSync(txt, { force: true }); fs.rmSync(mp3, { force: true });
  } else if (process.env.PIPER_MODEL) {
    // PIPER_PY = python.exe of a venv with piper-tts (runs `python -m piper`); else a `piper` command on PATH.
    const args = ["-m", process.env.PIPER_MODEL, "-f", path.resolve(file), "--length-scale", process.env.PIPER_LENGTH || "1.15"]; // >1 = slower speech
    if (process.env.PIPER_PY) execFileSync(process.env.PIPER_PY, ["-m", "piper", ...args], { input: text });
    else execFileSync("piper", args, { input: text });
  } else if (process.platform === "win32") {
    const ps1 = path.join(path.dirname(file), "_sapi.ps1");
    fs.writeFileSync(ps1, sapiScript());
    execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1], { env });
  } else if (process.platform === "darwin") {
    execFileSync("say", ["--file-format=WAVE", "--data-format=LEI16@22050", "-o", file, text]);
  } else {
    execFileSync("espeak-ng", ["-w", file, text]);
  }
}

function readWav(file) {
  const b = fs.readFileSync(file);
  let pos = 12, fmt = null, data = null;
  while (pos + 8 <= b.length) {
    const id = b.toString("ascii", pos, pos + 4), size = b.readUInt32LE(pos + 4);
    if (id === "fmt ") fmt = { channels: b.readUInt16LE(pos + 10), rate: b.readUInt32LE(pos + 12), bits: b.readUInt16LE(pos + 22) };
    if (id === "data") { data = b.subarray(pos + 8, Math.min(pos + 8 + size, b.length)); break; }
    pos += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("bad wav " + file);
  return { fmt, data };
}

function writeWav(file, fmt, data) {
  const h = Buffer.alloc(44);
  const byteRate = fmt.rate * fmt.channels * fmt.bits / 8;
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(fmt.channels, 22);
  h.writeUInt32LE(fmt.rate, 24); h.writeUInt32LE(byteRate, 28);
  h.writeUInt16LE(fmt.channels * fmt.bits / 8, 32); h.writeUInt16LE(fmt.bits, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

const silence = (fmt, sec) => Buffer.alloc(Math.round(sec * fmt.rate) * fmt.channels * fmt.bits / 8);
const seconds = (fmt, buf) => buf.length / (fmt.rate * fmt.channels * fmt.bits / 8);

// ---------- build ----------
export function build({ out, scenes, voice = {}, pilot = null }) {
  // pilot = { sceneId: [beat indexes] } builds a short test video with only those scenes and beats.
  if (pilot) scenes = scenes.filter((sc) => pilot[sc.id]).map((sc) => ({ ...sc, beats: pilot[sc.id].map((i) => sc.beats[i]) }));
  const voiceDir = path.join(out, "voice");
  const assetDir = path.join(out, "assets", "voice");
  fs.mkdirSync(voiceDir, { recursive: true });
  fs.mkdirSync(assetDir, { recursive: true });
  fs.mkdirSync(path.join(out, "compositions"), { recursive: true });

  let cursor = 0;
  const schedule = [];
  const hosts = [];
  const audios = [];
  let words = 0;

  for (const sc of scenes) {
    const parts = [];
    let fmt = null;
    for (const text of sc.beats) {
      words += text.split(/\s+/).length;
      const key = crypto.createHash("sha1").update(`${voice.name}|${voice.rate}|${process.env.ELEVENLABS_API_KEY ? "eleven|" + (process.env.ELEVENLABS_VOICE_ID || "") + "|" + (process.env.ELEVENLABS_MODEL || "") : ""}|${process.env.EDGE_VOICE ? "edge|" + process.env.EDGE_VOICE + "|" + (process.env.EDGE_RATE || "") : ""}|${process.env.PIPER_MODEL || ""}|${process.env.PIPER_LENGTH || ""}|${text}`).digest("hex").slice(0, 12);
      const file = path.join(voiceDir, key + ".wav");
      if (!fs.existsSync(file)) { makeSpeech(text, file, voice); process.stdout.write("."); }
      const w = readWav(file);
      fmt ||= w.fmt;
      parts.push(w.data);
    }
    const chunks = [silence(fmt, LEAD)];
    const starts = [];
    let t = LEAD;
    parts.forEach((p, i) => {
      starts.push(+t.toFixed(2));
      chunks.push(p);
      t += seconds(fmt, p);
      if (i < parts.length - 1) { chunks.push(silence(fmt, GAP)); t += GAP; }
    });
    chunks.push(silence(fmt, TAIL));
    t += TAIL;
    const dur = Math.ceil(t * 10) / 10;
    writeWav(path.join(assetDir, sc.id + ".wav"), fmt, Buffer.concat(chunks));

    const script = `
const B = ${JSON.stringify(starts)};
const tl = gsap.timeline({ paused: true });
document.querySelectorAll(".${sc.id} [data-beat]").forEach((el) => {
  const at = B[Math.min(parseInt(el.dataset.beat, 10), B.length - 1)] + parseFloat(el.dataset.off || "0") + 0.15;
  tl.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, at);
});
document.querySelectorAll(".${sc.id} [data-show]").forEach((el) => {
  tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power3.out" }, parseFloat(el.dataset.show));
});
${sc.js || ""}
window.__timelines["${sc.id}"] = tl;
`;
    fs.writeFileSync(path.join(out, "compositions", sc.id + ".html"), `<template>
<style>${BASE_CSS}${sc.css || ""}</style>
<div id="root" class="${sc.id}" data-composition-id="${sc.id}" data-width="1920" data-height="1080">${sc.body}</div>
<script>${script}</script>
</template>
`);
    hosts.push(`    <div id="${sc.id}" data-composition-id="${sc.id}" data-composition-src="compositions/${sc.id}.html" data-start="${cursor.toFixed(1)}" data-duration="${dur}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`);
    audios.push(`    <audio id="voice-${sc.id}" class="clip" src="assets/voice/${sc.id}.wav" data-start="${cursor.toFixed(1)}" data-duration="${(Math.floor(t * 100) / 100).toFixed(2)}" data-track-index="2" data-volume="1"></audio>`);
    schedule.push({ id: sc.id, start: +cursor.toFixed(1), end: +(cursor + dur).toFixed(1), beats: starts });
    cursor += dur;
  }

  fs.writeFileSync(path.join(out, "index.html"), `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0e1116; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${cursor.toFixed(1)}" data-width="1920" data-height="1080">
${hosts.join("\n")}
${audios.join("\n")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`);
  fs.writeFileSync(path.join(out, "schedule.json"), JSON.stringify(schedule, null, 1));
  console.log(`\nscenes ${scenes.length}, narration ${words} words, video ${(cursor / 60).toFixed(1)} min`);
  return schedule;
}
