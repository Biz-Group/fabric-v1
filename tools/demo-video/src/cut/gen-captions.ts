// For each cut: prints the scene timing, and writes WebVTT captions (audio tags stripped) and the
// poster time to out/. Run: node cut-info.mjs
import fs from "node:fs";
import { getPlan, SEQUENCES } from "./plan";
import { captionCues, CutId, FPS } from "./timeline";

const ts = (s: number) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
};
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

// Prefer balanced lines with a break at punctuation or a phrase boundary.
function wrap(text: string) {
  if (text.length <= 42) return text;
  let best = Infinity;
  let split = -1;
  for (let i = 1; i < text.length; i++) {
    if (text[i] !== " " || i > 42 || text.length - i - 1 > 42) continue;
    let cost = Math.abs(text.length - 2 * i);
    if (/[,.:]/.test(text[i - 1])) cost -= 20;
    if (/^(and|that|how|from|the|to|with|for|on)\b/.test(text.slice(i + 1))) cost -= 9;
    if (cost < best) {
      best = cost;
      split = i;
    }
  }
  return split < 0 ? text : text.slice(0, split) + "\n" + text.slice(split + 1);
}

const out = process.argv.includes("--review") ? "out/review" : "out";
fs.mkdirSync(out, { recursive: true });
for (const cut of ["tour", "film"] as CutId[]) {
  const p = getPlan(cut);
  console.log(`\n${cut}: ${mmss(p.tl.total)} (${p.tl.total.toFixed(1)} s)`);
  for (const id of p.tl.order) {
    const s = p.tl.scenes[id];
    console.log(`  ${id.padEnd(14)} ${s.start.toFixed(1).padStart(6)} → ${s.end.toFixed(1).padStart(6)}  ${(s.end - s.start).toFixed(1).padStart(5)} s${s.placeholder ? "  (voice pending)" : ""}`);
  }
  const cues = captionCues(p.tl);
  if (out === "out/review") {
    const starts = Object.fromEntries(p.tl.order.map((id) => [id, p.tl.scenes[id].start]));
    const screens = p.screens.flatMap(({ still, seq }) =>
      still ? [still.includes("/") ? still + ".jpg" : "cap/" + still + ".jpg"] : SEQUENCES[seq!],
    );
    const info = { starts, total: p.tl.total, fps: FPS, vo: p.tl.scenes, screens: [...new Set(screens)] };
    fs.writeFileSync(`${out}/cut-${cut}.json`, JSON.stringify(info));
  }
  const body = cues.map((c, i) => {
    const end = Math.min(Math.max(c.end + 0.25, c.start + 1), cues[i + 1]?.start ?? Infinity);
    // Leave the Copy button and AskFabric composer visible.
    const position = c.text.startsWith("and a change plan") ? " line:16%" : c.text.startsWith("AskFabric answers") ? " line:63%" : "";
    return `${i + 1}\n${ts(c.start)} --> ${ts(end)}${position}\n${wrap(c.text)}`;
  }).join("\n\n");
  fs.writeFileSync(`${out}/cut-${cut}.en.vtt`, `WEBVTT\n\n${body}\n`);
  fs.writeFileSync(`${out}/cut-${cut}-poster-at.txt`, p.poster.toFixed(2));
}
