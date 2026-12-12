// Voices the clips in clips.json with Eleven v4: one MP3 and its character alignment per clip,
// written to public/vo2, then rebuilds public/vo2/index.json (see vo-index.mjs).
// Usage: ELEVENLABS_API_KEY=... node tts.mjs [clipId ...]
// Without ids it voices every clip that is still a placeholder; with ids, exactly those.
import fs from "node:fs";
import { buildIndex } from "./vo-index.mjs";

// The chosen narrator (confirmed 2026-12-11). The November tour's script used
// tnSpp4vdxKPjI9w0GnoV, which disagreed with the README.
const VOICE = "Fusz6E05Jf8e5xqSb8Sd";
const DIR = "public/vo2";
const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error("Set ELEVENLABS_API_KEY.");
  process.exit(1);
}
const { clips } = JSON.parse(fs.readFileSync("clips.json", "utf8"));
const only = process.argv.slice(2);
fs.mkdirSync(DIR, { recursive: true });
const index = fs.existsSync(`${DIR}/index.json`) ? JSON.parse(fs.readFileSync(`${DIR}/index.json`, "utf8")) : {};

for (const c of clips) {
  if (only.length ? !only.includes(c.id) : index[c.id]?.placeholder === false) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_192`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      text: c.text,
      model_id: "eleven_v4",
      seed: 7,
      voice_settings: { stability: 0.5, similarity_boost: 0.8 },
    }),
  });
  if (!res.ok) {
    console.error(c.id, res.status, await res.text());
    process.exit(1);
  }
  const j = await res.json();
  fs.writeFileSync(`${DIR}/${c.id}.mp3`, Buffer.from(j.audio_base64, "base64"));
  fs.writeFileSync(`${DIR}/${c.id}.json`, JSON.stringify(j.alignment ?? j.normalized_alignment));
  console.log(c.id, "voiced");
}

buildIndex();
