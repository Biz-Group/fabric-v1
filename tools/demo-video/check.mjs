// Validate the shipped files independently of any local recordings or render cache.
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { parseVtt } from "../../src/features/onboarding/parse-vtt.ts";

const { clips, cuts } = JSON.parse(fs.readFileSync("clips.json", "utf8"));
const probe = (file) => JSON.parse(execFileSync("ffprobe", [
  "-v", "error", "-show_streams", "-of", "json", file,
])).streams;

for (const cut of ["film", "tour"]) {
  const base = `../../public/demo/fabric-${cut}`;
  const [video, audio, subs] = probe(base + ".mp4");
  assert.deepEqual([video.codec_name, video.width, video.height, video.r_frame_rate], ["h264", 1920, 1080, "30/1"]);
  assert.deepEqual([audio.codec_name, audio.sample_rate, audio.channels], ["aac", "48000", 2]);
  assert.ok(Math.abs(Number(audio.duration) - Number(video.duration)) < 0.2, "Audio and video lengths differ");
  assert.deepEqual([subs.codec_name, subs.tags.language], ["mov_text", "eng"]);
  const [poster] = probe(base + "-poster.jpg");
  assert.deepEqual([poster.width, poster.height], [1280, 720]);

  const cues = parseVtt(fs.readFileSync(base + ".en.vtt", "utf8"));
  const script = cuts[cut].map((id) => clips.find((c) => c.id === id).text).join(" ").replace(/\[[^\]]*\]\s*/g, "");
  assert.equal(cues.map((cue) => cue.text).join(" "), script, "Transcript differs from clips.json");
  let end = 0;
  for (const cue of cues) {
    assert.ok(end <= cue.start && cue.start < cue.end && cue.end <= Number(video.duration), cue.text);
    end = cue.end;
  }

  const result = spawnSync("ffmpeg", [
    "-hide_banner", "-nostats", "-i", base + ".mp4", "-vn", "-sn",
    "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-",
  ], { encoding: "utf8" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  const loudness = Number(result.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  const peak = Number(result.stderr.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  assert.ok(Math.abs(loudness + 16) <= 0.5 && peak <= -1, `Check ${cut} mix: ${loudness} LUFS, ${peak} dBTP`);
  console.log(`${cut}: ${video.nb_frames} frames, ${cues.length} cues, ${loudness} LUFS, ${peak} dBTP`);

  if (process.argv.includes("--compare")) {
    const review = `out/review/fabric-${cut}`;
    const captions = (path) => fs.readFileSync(path + ".en.vtt", "utf8").replaceAll("\r\n", "\n");
    assert.equal(captions(review), captions(base));
    assert.equal(probe(review + ".mp4")[0].nb_frames, video.nb_frames);
    // Parallel browser rendering and H.264 encoding can introduce small pixel differences.
    const diff = spawnSync("ffmpeg", [
      "-hide_banner", "-nostats", "-i", base + ".mp4", "-i", review + ".mp4",
      "-lavfi", "ssim", "-an", "-sn", "-f", "null", "-",
    ], { encoding: "utf8" });
    assert.equal(diff.status, 0, diff.stderr);
    const similarity = Number(diff.stderr.match(/All:([\d.]+)/)?.[1]);
    assert.ok(similarity > 0.995, `Review the ${cut} picture. SSIM = ${similarity}`);
    const hash = (path) => execFileSync("ffmpeg", [
      "-v", "error", "-i", path + ".mp4", "-map", "0:a:0", "-c:a", "copy", "-f", "hash", "-hash", "sha256", "-",
    ], { encoding: "utf8" });
    console.log(`${cut}: SSIM ${similarity}, audio ${hash(base) === hash(review) ? "identical" : "differs"}`);
  }
}
