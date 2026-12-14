// Finish local review copies without touching the masters or public/demo.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createHash } from "node:crypto";

execFileSync(process.execPath, ["cut-info.mjs", "--review"], { stdio: "inherit" });
const read = (file) => fs.readFileSync(file, "utf8");
const duration = (file) => Number(execFileSync("ffprobe", [
  "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
]));
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
const poster = (video, time, output) =>
  ff("-ss", time.trim(), "-i", video, "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "2", output);

// Optional comparison with archived December cuts.
const cuts = ["tour", "film"];
const original = { tour: 129.2, film: 122.1 };
const compare = cuts.every((cut) => {
  const video = `out/previous/fabric-${cut}-master.mp4`;
  const vtt = `out/previous/cut-${cut}.en.vtt`;
  return fs.existsSync(video) && Math.abs(duration(video) - original[cut]) < 0.2 &&
    fs.existsSync(vtt) && read(vtt).includes("Fabric captures how work really happens") &&
    fs.existsSync(`out/previous/cut-${cut}-poster-at.txt`);
});

// Measure first so the same loudness target works for both narrations.
function audioFilter(video) {
  const target = "loudnorm=I=-16:TP=-1.9:LRA=11";
  const result = spawnSync("ffmpeg", [
    "-hide_banner", "-nostats", "-i", video, "-vn", "-af", target + ":print_format=json", "-f", "null", "-",
  ], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr);
  const a = JSON.parse(result.stderr.slice(result.stderr.lastIndexOf("{"), result.stderr.lastIndexOf("}") + 1));
  return target + `:measured_I=${a.input_i}:measured_TP=${a.input_tp}:measured_LRA=${a.input_lra}` +
    `:measured_thresh=${a.input_thresh}:offset=${a.target_offset}:linear=true`;
}

const files = {};
const plans = {};
for (const cut of cuts) {
  const info = JSON.parse(read(`out/review/cut-${cut}.json`));
  if (Object.values(info.vo).some((scene) => scene.placeholder)) throw new Error(`Missing narration in ${cut}. Check npm run vo-index.`);
  plans[cut] = info;
}
execFileSync("python", ["score.py"], { stdio: "inherit" });

const data = { compare, starts: {}, subtitles: {} };
for (const cut of cuts) {
  const raw = `out/fabric-${cut}-master.mp4`;
  const source = `out/review/cut-${cut}`;
  const dest = `out/review/fabric-${cut}`;
  const { total, starts } = plans[cut];
  if (Math.abs(duration(raw) - total) > 0.2) throw new Error(`Re-render ${cut} before finishing it`);
  data.starts[cut] = starts;
  data.subtitles[cut] = [read(source + ".en.vtt")];
  if (compare) {
    data.subtitles[cut].push(read(`out/previous/cut-${cut}.en.vtt`));
    poster(`out/previous/fabric-${cut}-master.mp4`, read(`out/previous/cut-${cut}-poster-at.txt`), `out/review/original-${cut}.jpg`);
  }
  fs.copyFileSync(source + ".en.vtt", dest + ".en.vtt");
  const mix = `out/review/${cut}-mix.wav`;
  const gain = cut === "film" ? -18 : -17;
  ff("-i", raw, "-i", `out/review/${cut}-sound.wav`,
    "-filter_complex", `[1:a]volume=${gain}dB[bg];[0:a][bg]amix=inputs=2:duration=first:normalize=0[mix]`,
    "-map", "[mix]", "-c:a", "pcm_f32le", "-ar", "48000", mix);
  ff("-i", raw, "-i", mix, "-i", dest + ".en.vtt", "-map", "0:v:0", "-map", "1:a:0", "-map", "2:0",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-af", audioFilter(mix), "-ar", "48000", "-c:a", "aac", "-b:a", "224k",
    "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-disposition:s:0", "0", "-movflags", "+faststart", dest + ".mp4");
  poster(dest + ".mp4", read(source + "-poster-at.txt"), dest + ".jpg");
  for (const suffix of [".mp4", ".jpg", ".en.vtt"]) {
    files[`fabric-${cut}${suffix}`] = createHash("sha256").update(fs.readFileSync(dest + suffix)).digest("hex");
  }
}

// Inline captions so Chrome can play the page directly from disk.
const html = read("review.html").replace("REVIEW_DATA", () => JSON.stringify(data).replaceAll("<", "\\u003c"));
fs.writeFileSync("out/review/index.html", html);
fs.writeFileSync("out/review/files.json", JSON.stringify(files, null, 2));
console.log("Open out/review/index.html");
