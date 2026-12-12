// Downloads the UI sound effects (CC0 sounds from @remotion/sfx) into public/sfx/,
// trimmed so each one starts on its first audible sample: cues land on exact frames.
// Usage: node sfx.mjs
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const SOUNDS = {
  click: "https://remotion.media/mouse-click.wav", // Pixeliota, freesound 678248, CC0
  whoosh: "https://remotion.media/whoosh.wav", // 1bob, freesound 831936, CC0
};

fs.mkdirSync("public/sfx", { recursive: true });
for (const [name, url] of Object.entries(SOUNDS)) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const raw = `public/sfx/${name}.raw.wav`;
  fs.writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af", "silenceremove=start_periods=1:start_threshold=-50dB", `public/sfx/${name}.wav`]);
  fs.rmSync(raw);
  console.log(name, "ok");
}

// Keystrokes get a soft key tap instead of the mouse click. @remotion/sfx has no keyboard
// sound, so it is synthesised: a short band-passed noise burst over a faint low thump.
// Three variants (different noise seed and tone) so typing doesn't sound mechanical.
[
  [11, 2000, 190],
  [23, 1700, 170],
  [37, 2300, 210],
].forEach(([seed, hp, thump], i) => {
  const out = `public/sfx/key${i + 1}.wav`;
  execFileSync("ffmpeg", [
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `anoisesrc=d=0.05:c=pink:a=0.9:r=44100:seed=${seed}`,
    "-f", "lavfi", "-i", `sine=f=${thump}:d=0.03:sample_rate=44100`,
    "-filter_complex",
    `[0]highpass=f=${hp},lowpass=f=7000,afade=t=in:d=0.002,afade=t=out:st=0.004:d=0.04[n];` +
      `[1]volume=0.45,afade=t=out:st=0:d=0.03[s];[n][s]amix=inputs=2:normalize=0,aformat=channel_layouts=stereo`,
    out,
  ]);
  console.log(`key${i + 1}`, "ok");
});
