// For each cut: prints the scene timing, and writes WebVTT captions (audio tags stripped) and the
// poster time to out/. Run: node cut-info.mjs
import fs from "node:fs";
import { getPlan } from "./plan";
import { captionCues, CutId } from "./timeline";

const ts = (s: number) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
};
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

fs.mkdirSync("out", { recursive: true });
for (const cut of ["tour", "film"] as CutId[]) {
  const p = getPlan(cut);
  console.log(`\n${cut}: ${mmss(p.tl.total)} (${p.tl.total.toFixed(1)} s)`);
  for (const id of p.tl.order) {
    const s = p.tl.scenes[id];
    console.log(`  ${id.padEnd(14)} ${s.start.toFixed(1).padStart(6)} → ${s.end.toFixed(1).padStart(6)}  ${(s.end - s.start).toFixed(1).padStart(5)} s${s.placeholder ? "  (voice pending)" : ""}`);
  }
  const cues = captionCues(p.tl);
  const body = cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(Math.min(Math.max(c.end + 0.25, c.start + 1), cues[i + 1]?.start ?? Infinity))}\n${c.text}`).join("\n\n");
  fs.writeFileSync(`out/cut-${cut}.en.vtt`, `WEBVTT\n\n${body}\n`);
  fs.writeFileSync(`out/cut-${cut}-poster-at.txt`, p.poster.toFixed(2));
}
