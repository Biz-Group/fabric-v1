// Builds public/vo2/index.json, the one file the cuts read their timing from: per clip, its
// character alignment, its duration, and whether it is a placeholder.
//
// A clip has real voice when public/vo2/<id>.mp3 and <id>.json exist and the alignment spells
// out the clip's current text. Every other clip gets a placeholder: the text spread evenly at
// the narrator's measured speaking rate, so the cuts can be timed and reviewed as silent
// animatics before any voice is generated. Editing a clip's text turns it back into a
// placeholder until it is voiced again.
//
// Usage: node vo-index.mjs   (tts.mjs runs it too)
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const DIR = "public/vo2";
const stripTags = (s) => s.replace(/\[[^\]]*\]\s*/g, "");

// Speaking rate, measured on the November tour's real clips (public/vo), tags excluded.
function speakingRate() {
  try {
    const durations = JSON.parse(fs.readFileSync("public/vo/durations.json", "utf8"));
    let chars = 0;
    let secs = 0;
    for (const [id, d] of Object.entries(durations)) {
      const a = JSON.parse(fs.readFileSync(`public/vo/${id}.json`, "utf8"));
      chars += stripTags(a.characters.join("")).length;
      secs += d;
    }
    if (chars && secs) return chars / secs;
  } catch {
    // No November voice on this machine: fall back to a typical narration rate.
  }
  return 14.5;
}

function placeholder(text, rate) {
  const characters = [...text];
  const start = [];
  const end = [];
  let t = 0.05;
  let inTag = false;
  for (const ch of characters) {
    if (ch === "[") inTag = true;
    // Audio tags take no time; everything else, including spaces and punctuation, does.
    const d = inTag ? 0 : 1 / rate;
    start.push(t);
    t += d;
    end.push(t);
    if (ch === "]") inTag = false;
  }
  return { alignment: { characters, character_start_times_seconds: start, character_end_times_seconds: end }, duration: t + 0.25 };
}

export function buildIndex() {
  const { clips } = JSON.parse(fs.readFileSync("clips.json", "utf8"));
  fs.mkdirSync(DIR, { recursive: true });
  const rate = speakingRate();
  const index = {};
  for (const c of clips) {
    const mp3 = `${DIR}/${c.id}.mp3`;
    const json = `${DIR}/${c.id}.json`;
    let real = null;
    if (fs.existsSync(mp3) && fs.existsSync(json)) {
      const a = JSON.parse(fs.readFileSync(json, "utf8"));
      const recorded = a.characters.join("");
      // Reuse the first sentence of the December welcome. End in the pause
      // before the second direction, and keep captions on the same edit.
      if (c.id === "t-welcome" && c.text === "[warm] Welcome to Fabric!" && recorded.startsWith(c.text + " [excited]")) {
        const n = c.text.length;
        const alignment = {
          characters: a.characters.slice(0, n),
          character_start_times_seconds: a.character_start_times_seconds.slice(0, n),
          character_end_times_seconds: a.character_end_times_seconds.slice(0, n),
        };
        real = { alignment, duration: alignment.character_end_times_seconds.at(-1) + 0.06 };
      } else if (recorded === c.text) {
        const duration = Number(
          execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3]).toString().trim(),
        );
        real = { alignment: a, duration };
      }
    }
    index[c.id] = real ? { ...real, placeholder: false, text: c.text } : { ...placeholder(c.text, rate), placeholder: true, text: c.text };
  }
  fs.writeFileSync(`${DIR}/index.json`, JSON.stringify(index));
  const rows = Object.entries(index).map(([id, v]) => `${id.padEnd(14)} ${v.duration.toFixed(1).padStart(5)}s ${v.placeholder ? "placeholder" : "voiced"}`);
  console.log(`speaking rate ${rate.toFixed(1)} chars/s\n${rows.join("\n")}`);
}

if (process.argv[1]?.endsWith("vo-index.mjs")) buildIndex();
