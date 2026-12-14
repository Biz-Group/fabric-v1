// Scene timing for the two cuts (Tour and Film), from public/vo2/index.json (vo-index.mjs).
// A clip that has been voiced carries its real alignment; one that hasn't carries a placeholder
// at the November narrator's speaking rate, so the cuts can be built and reviewed as animatics
// first. Nothing here runs at import: a missing phrase throws when that cut's length is worked
// out (Root's calculateMetadata), so it breaks only that cut, not the studio.
import index from "../../public/vo2/index.json";
import clipsFile from "../../clips.json";

export const FPS = 30;
export type CutId = "tour" | "film";

type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};
type Clip = { alignment: Alignment; duration: number; placeholder: boolean; text: string };
const CLIPS = index as Record<string, Clip>;

export type Scene = { id: string; start: number; vo: number; end: number; dur: number; placeholder: boolean; text: string };
type LocalW = (phrase: string, edge?: "start" | "end") => number;

/** Seconds from the clip's own start at which `phrase` starts (or ends) being spoken. */
function localW(id: string, phrase: string, edge: "start" | "end" = "start"): number {
  const a = CLIPS[id]?.alignment;
  if (!a) throw new Error(`No voice index entry for ${id}: run node vo-index.mjs`);
  const text = a.characters.join("").toLowerCase();
  const i = text.indexOf(phrase.toLowerCase());
  if (i < 0) throw new Error(`"${phrase}" not found in ${id}`);
  return edge === "start" ? a.character_start_times_seconds[i] : a.character_end_times_seconds[i + phrase.length - 1];
}

// Per-scene pacing. lead: silence before the voice. tail: a held beat after it. hold: the
// earliest the scene may end, in seconds after the voice starts, so an explainer's run-out
// (such as Voices' hand-off into the app) is never cut by the next scene.
type Rule = { lead?: number; tail?: number; hold?: (lw: LocalW) => number };
const RULES: Record<string, Rule> = {
  "t-welcome": { lead: 0.45, tail: 0.55 },
  "f-problem": { lead: 0.8, hold: (lw) => lw("the exceptions") + 2.6 },
  // App scenes that follow an explainer leave time for the window to rise in.
  "t-workspace": { lead: 0.6 },
  "f-capture": { lead: 0.6 },
  // The overview card hands over to the app (1.5 s), the app fades in (0.6 s), and its
  // evidence column holds under a focus for 2.2 s.
  "s-voices": { hold: (lw) => lw("it all becomes") + 1.5 + 0.6 + 2.2 },
  // The answer's sources hold in focus after the last word.
  "s-ask": { hold: (lw) => lw("every claim", "end") + 2.45 },
  "f-assistants": { hold: (lw) => lw("same sources") + 2.12 },
  "f-close": { lead: 0.8 },
};
const GAP = 0.55;
/** The end card's hold after the last scene. */
const END_HOLD: Record<CutId, number> = { tour: 1.83, film: 2.4 };

export type Timeline = {
  cut: CutId;
  order: string[];
  scenes: Record<string, Scene>;
  total: number;
  /** Absolute time at which `phrase` starts (or ends) in clip `id`. */
  w: (id: string, phrase: string, edge?: "start" | "end") => number;
};

export function makeTimeline(cut: CutId): Timeline {
  const order = (clipsFile.cuts as Record<CutId, string[]>)[cut];
  const scenes: Record<string, Scene> = {};
  let t = 0;
  for (const id of order) {
    const clip = CLIPS[id];
    if (!clip) throw new Error(`No voice index entry for ${id}: run node vo-index.mjs`);
    const r = RULES[id] ?? {};
    const vo = t + (r.lead ?? 0.3);
    const local = Math.max(clip.duration + GAP, r.hold?.((p, e) => localW(id, p, e)) ?? 0);
    const end = vo + local + (r.tail ?? 0);
    scenes[id] = { id, start: t, vo, end, dur: clip.duration, placeholder: clip.placeholder, text: clip.text };
    t = end;
  }
  return {
    cut,
    order,
    scenes,
    total: t + END_HOLD[cut],
    w: (id, phrase, edge = "start") => scenes[id].vo + localW(id, phrase, edge),
  };
}

/** The narration as it is shown or captioned: audio tags removed. */
export const spoken = (text: string) => text.replace(/\[[^\]]*\]\s*/g, "").trim();

/** Spoken cues (tags stripped) with absolute times, for building WebVTT captions. */
export function captionCues(tl: Timeline, maxWords = 14) {
  const cues: { start: number; end: number; text: string }[] = [];
  for (const id of tl.order) {
    const a = CLIPS[id].alignment;
    const words: { text: string; start: number; end: number }[] = [];
    let cur = "";
    let s = 0;
    let inTag = false;
    a.characters.forEach((ch, i) => {
      if (ch === "[") inTag = true;
      if (inTag) {
        if (ch === "]") inTag = false;
        return;
      }
      if (/\s/.test(ch)) {
        if (cur) words.push({ text: cur, start: s, end: a.character_end_times_seconds[i - 1] });
        cur = "";
        return;
      }
      if (!cur) s = a.character_start_times_seconds[i];
      cur += ch;
    });
    if (cur) words.push({ text: cur, start: s, end: a.character_end_times_seconds.at(-1)! });

    let group: typeof words = [];
    const flush = () => {
      if (!group.length) return;
      cues.push({
        start: tl.scenes[id].vo + group[0].start,
        end: tl.scenes[id].vo + group.at(-1)!.end,
        text: group.map((g) => g.text).join(" "),
      });
      group = [];
    };
    for (const word of words) {
      group.push(word);
      const action = (id === "t-capture" && word.text === "interview,") || (id === "s-ask" && word.text === "language");
      if (action || /[.!?:;]$/.test(word.text) || (group.length >= 5 && /,$/.test(word.text)) || group.length >= maxWords) flush();
    }
    flush();
  }
  return cues;
}
