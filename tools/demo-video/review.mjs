// Finish local review copies without touching the masters or public/demo.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";

execFileSync(process.execPath, ["cut-info.mjs", "--review"], { stdio: "inherit" });
const read = (file) => fs.readFileSync(file, "utf8");
const duration = (file) => Number(execFileSync("ffprobe", [
  "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
]));
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
const poster = (video, time, output) =>
  ff("-ss", time.trim(), "-i", video, "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "2", output);

// Only offer comparison when both original cuts and their matching sidecars
// are present. The normal render and cut-info commands reuse those paths.
const cuts = ["tour", "film"];
const original = { tour: 129.2, film: 122.1 };
const compare = cuts.every((cut) => {
  const video = `out/fabric-${cut}-master.mp4`;
  const vtt = `out/cut-${cut}.en.vtt`;
  return fs.existsSync(video) && Math.abs(duration(video) - original[cut]) < 0.2 &&
    fs.existsSync(vtt) && read(vtt).includes("Fabric captures how work really happens") &&
    fs.existsSync(`out/cut-${cut}-poster-at.txt`);
});

// Measure first so the same loudness target works for both narrations.
function audioFilter(video) {
  const target = "loudnorm=I=-16:TP=-1.5:LRA=11";
  const result = spawnSync("ffmpeg", [
    "-hide_banner", "-nostats", "-i", video, "-vn", "-af", target + ":print_format=json", "-f", "null", "-",
  ], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr);
  const a = JSON.parse(result.stderr.slice(result.stderr.lastIndexOf("{"), result.stderr.lastIndexOf("}") + 1));
  return target + `:measured_I=${a.input_i}:measured_TP=${a.input_tp}:measured_LRA=${a.input_lra}` +
    `:measured_thresh=${a.input_thresh}:offset=${a.target_offset}:linear=true`;
}

const data = { compare, starts: {}, subtitles: {} };
for (const cut of cuts) {
  const raw = `out/review/${cut}-raw.mp4`;
  const source = `out/review/cut-${cut}`;
  const dest = `out/review/fabric-${cut}`;
  const { total, starts } = JSON.parse(read(source + ".json"));
  if (Math.abs(duration(raw) - total) > 0.2) throw new Error(`Re-render ${cut} before finishing it`);
  data.starts[cut] = starts;
  data.subtitles[cut] = [read(source + ".en.vtt")];
  if (compare) {
    data.subtitles[cut].push(read(`out/cut-${cut}.en.vtt`));
    poster(`out/fabric-${cut}-master.mp4`, read(`out/cut-${cut}-poster-at.txt`), `out/review/original-${cut}.jpg`);
  }
  fs.copyFileSync(source + ".en.vtt", dest + ".en.vtt");
  poster(raw, read(source + "-poster-at.txt"), dest + ".jpg");
  ff("-i", raw, "-i", dest + ".en.vtt", "-map", "0:v:0", "-map", "0:a:0", "-map", "1:0",
    "-c:v", "copy", "-af", audioFilter(raw), "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
    "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-disposition:s:0", "0", "-movflags", "+faststart", dest + ".mp4");
}

// Inline captions so Chrome can play the page directly from disk.
const html = read("review.html").replace("REVIEW_DATA", () => JSON.stringify(data).replaceAll("<", "\\u003c"));
fs.writeFileSync("out/review/index.html", html);
console.log("Open out/review/index.html");
