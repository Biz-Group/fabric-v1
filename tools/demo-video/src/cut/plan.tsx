// What each scene shows, for either cut. A scene is a function of its own timing: it sets its
// own entry state (the screen, camera and cursor it needs) rather than assuming what the scene
// before it left, so the same scene works in the Tour and the Film. Visual cues are phrases from
// clips.json; keep them in step when the narration changes.
import React from "react";
import manifest from "../../public/cap/manifest.json";
import askManifest from "../../public/cap-ask/manifest.json";
import { Interview } from "../explainers/Interview";
import { Assistants } from "../explainers/Assistants";
import { Lanes } from "../explainers/Lanes";
import { Problem } from "../explainers/Problem";
import { Voices } from "../explainers/Voices";
import { C, prog } from "../explainers/theme";
import { TitleCard, TitleWord } from "./cards";
import { CutId, makeTimeline, Scene, Timeline } from "./timeline";

export type Box = { x: number; y: number; w: number; h: number };
/** still: a name in public/cap, or a path under public/ such as "cap-ask/ask-answer". */
export type Screen = { at: number; still?: string; seq?: string; dur?: number };
export type Cam = { at: number; x: number; y: number; s: number; dur?: number };
// curve: overrides the cursor's spring, e.g. to drag in step with a captured sequence.
export type Cur = { at: number; x: number; y: number; click?: boolean; dur?: number; hide?: boolean; curve?: (p: number) => number };
// ring: outline only, for a small target inside a larger focused one.
export type Hl = { from: number; to: number; box: Box; pad?: number; ring?: boolean };
/**
 * Anything drawn over the app window: explainers, title cards, stand-ins. `render` gets the
 * cut's absolute time. opaque: it covers the frame, so the chapter bar steps aside for it.
 * depth: how far it pushes the app behind it out of focus.
 */
export type Overlay = {
  from: number;
  to: number;
  fadeIn: number;
  fadeOut: number;
  opaque: boolean;
  depth?: (t: number) => number;
  /** Drawn above every other overlay (labels that must stay readable). */
  top?: boolean;
  render: (t: number) => React.ReactNode;
};

export type Plan = {
  cut: CutId;
  tl: Timeline;
  screens: Screen[];
  cams: Cam[];
  cursor: Cur[];
  highlights: Hl[];
  overlays: Overlay[];
  keys: number[];
  keycaps: { from: number; to: number }[];
  /** Tour only: the chapter bar's steps and when each becomes current. */
  chapters: { at: number; label: string }[];
  /** When the app window first rises in, and when the chapter bar leaves. */
  appAt: number;
  chromeTo: number;
  poster: number;
};

export const CLICK = 0.75; // cursor travel time
const HOVER = 0.3; // a control shows its hover state this long before the click lands
export const REST = { x: 960, y: 540, s: 1 };

// ---------------------------------------------------------------------------
// Element boxes (CSS px in the 1920x1080 app), measured from the live DOM by capture.mjs
const st = manifest.states as Record<string, Record<string, Box | null>>;
const tree = st.home.tree!;
const palette = st["cmdk-empty"].palette!;
const B = {
  learning: st.home.learning!,
  pm: st.learning.pm!,
  pmflow: st.dept.pmflow!,
  treePanel: { x: tree.x - 4, y: 72, w: tree.w + 8, h: tree.y + tree.h - 66 },
  cmdkResult: { x: palette.x + 8, y: st.cmdk.result!.y - 9, w: palette.w - 16, h: 38 },
  interview: st.proc.interview!,
  voice: st.proc.voice!,
  upload: st.proc.upload!,
  tabContributions: st.proc.tabContributions!,
  tabFlow: st.proc.tabFlow!,
  tabInsights: st.proc.tabInsights!,
  tabRecommendations: st.proc.tabRecommendations!,
  player: st.conv.player!,
  summary: st.conv.summary!,
  corroborated: st["ov-evidence"].corroborated!,
  sources: st["ov-evidence"].sources!,
  flowNode: st["flow-panned"].flowNode!,
  bottleneckTag: st["flow-panned"].bottleneckTag!,
  findings: st.insights.findings!,
  recList: st.recs.list!,
  recQuotes: st.recs.quotes!,
  tryIt: st["recs-plan"].tryIt!,
  plan: st["recs-plan"].plan!,
  copy: st["recs-plan"].copy!,
};
const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const typed = (manifest as { typed?: number }).typed ?? 5;

// AskFabric (capture-ask.mjs): its own manifest, beside the main one.
const ask = askManifest as { states: Record<string, Record<string, Box | null>>; sequences: Record<string, string[]>; typed: number };
const A = {
  askRow: ask.states["ask-cmdk"].askRow!,
  send: ask.states["ask-composer"].send!,
  sources: ask.states["ask-answer"].sources!,
};
// The answer took 40 s to arrive, almost all of it AskFabric reading the process: keep a few
// frames of its reading steps, evenly spread, before the finished answer.
const streamFrames = ask.sequences.ask_stream;
export const SEQUENCES: Record<string, string[]> = {
  ...manifest.sequences,
  ask_think: [0, 3, 6, 12, 20, 30, 45, 60].map((i) => streamFrames[Math.min(i, streamFrames.length - 2)]),
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Ctx = {
  S: Scene;
  /** Absolute time of a phrase in this scene's clip. */
  w: (phrase: string, edge?: "start" | "end") => number;
  prev?: Scene;
  next?: Scene;
  p: Plan;
};

/** An explainer covering the frame for its scene, fading in over whatever came before. */
const explainer = (S: Scene, render: (local: number) => React.ReactNode, to = S.end - 0.3): Overlay => ({
  from: S.start,
  to,
  fadeIn: 0.5,
  fadeOut: 0.8,
  opaque: true,
  render: (t) => render(t - S.start),
});

// ---------------------------------------------------------------------------
const SCENES: Record<string, (c: Ctx) => void> = {
  "t-welcome": ({ S, p }) => {
    p.overlays.push({ from: 0, to: S.end - 0.45, fadeIn: 0, fadeOut: 0.65, opaque: true,
      render: (t) => <TitleCard t={t} t0={0} kicker="Welcome to" words={[{ text: "Your first AI interview", at: 0.8, color: C.accent }]} /> });
    p.poster = S.end - 0.6;
  },

  "f-problem": ({ S, w, p }) => {
    const o = S.start;
    p.poster = w("the exceptions") + 1.55;
    const cues = { doc: S.vo - o - 0.4, heads: w("people's heads") - o, stale: w("go stale") - o, exceptions: w("the exceptions") - o };
    p.overlays.push({ ...explainer(S, (t) => <Problem t={t} cues={cues} />), fadeIn: 0 });
  },

  "t-workspace": ({ S, w, p, next }) => {
    const click1 = w("functions", "end") + 0.15;
    const click2 = Math.max(w("departments", "end") + 0.15, click1 + 1.0);
    const ctrlK = Math.max(w("Control K"), click2 + 0.8);
    const typedAt = ctrlK + 1.22;
    // The next scene opens the process from the palette.
    const resultClick = (next?.start ?? S.end) + 0.2;
    const keyTimes = Array.from({ length: typed }, (_, i) => ctrlK + 0.4 + (i * (typedAt - ctrlK - 0.4)) / (typed - 1));
    p.screens.push(
      { at: S.start - 1.5, still: "home" },
      { at: click1 - HOVER, still: "home-hover" },
      { at: click1 + 0.15, still: "learning" },
      { at: click2 - HOVER, still: "learning-hover" },
      { at: click2 + 0.15, still: "dept" },
      { at: ctrlK + 0.1, still: "cmdk-empty" },
      ...keyTimes.map((at, i) => ({ at, still: i === typed - 1 ? "cmdk" : `cmdk-${i + 1}` })),
    );
    p.keys.push(...keyTimes);
    p.keycaps.push({ from: ctrlK, to: typedAt });
    p.cams.push(
      { at: S.start - 1.5, ...REST, dur: 0.01 },
      { at: w("Process Tree"), x: 430, y: 330, s: 1.5 },
      { at: ctrlK - 0.1, x: 960, y: 270, s: 1.85 },
    );
    p.cursor.push(
      { at: Math.min(w("functions") - 0.4, click1 - CLICK - 0.1), ...center(B.learning), hide: false, dur: 0.01 },
      { at: click1 - CLICK, ...center(B.learning), click: true },
      { at: click2 - CLICK, ...center(B.pm), click: true },
      { at: click2 + 0.5, ...center(B.pmflow) },
    );
    p.highlights.push(
      { from: w("Process Tree"), to: click1 - CLICK, box: B.treePanel, pad: 4 },
      { from: typedAt, to: resultClick, box: B.cmdkResult, pad: 2 },
    );
    p.chapters.push({ at: S.start, label: "Navigate" });
  },

  "t-capture": ({ S, w, p, prev }) => {
    const resultClick = S.start + 0.2;
    const interviewClick = w("Start AI interview", "end") + 0.1;
    const solo = w("Or record");
    const contribClick = w("lands in Contributions", "end") + 0.1;
    if (prev?.id === "t-workspace") p.cursor.push({ at: resultClick - CLICK, ...center(B.cmdkResult), click: true });
    p.screens.push(
      { at: resultClick + 0.15, still: "proc" },
      { at: interviewClick - HOVER, still: "proc-hover-interview" },
      { at: interviewClick + 0.15, still: "modal" },
      { at: solo - 0.1, still: "proc" },
      { at: contribClick - HOVER, still: "proc-hover-contributions" },
      { at: contribClick + 0.15, still: "conv" },
      { at: w("full transcript"), seq: "conv_scroll", dur: 1.6 },
    );
    p.cams.push(
      { at: S.start + 0.1, ...REST },
      { at: w("Hit Start") - 0.2, x: 1500, y: 170, s: 1.7 },
      { at: interviewClick + 0.15, x: 960, y: 540, s: 1.4 },
      { at: solo - 0.1, x: 1500, y: 170, s: 1.7 },
      { at: w("Each one") - 0.3, ...REST },
      { at: w("the audio") - 0.2, x: 1590, y: 470, s: 1.55 },
    );
    p.cursor.push(
      { at: interviewClick - CLICK, ...center(B.interview), click: true },
      { at: solo, ...center(B.voice) },
      { at: w("upload a recording") - 0.3, ...center(B.upload) },
      { at: contribClick - CLICK, ...center(B.tabContributions), click: true },
      { at: w("the audio") - 0.3, x: 1340, y: 400 },
    );
    p.highlights.push(
      { from: w("Hit Start") + 0.2, to: interviewClick, box: B.interview },
      { from: w("voice note") - 0.2, to: w("upload a recording") - 0.1, box: B.voice },
      { from: w("upload a recording") + 0.2, to: w("Each one") - 0.2, box: B.upload },
      { from: w("the audio"), to: w("a summary"), box: B.player },
      { from: w("a summary"), to: w("full transcript"), box: B.summary },
    );
    p.chapters.push({ at: S.start, label: "Capture" });
  },

  "f-capture": ({ S, w, p }) => {
    const click = w("AI interviewer", "end") + 0.1;
    const interview = w("each person") + 0.38;
    p.overlays.push({ from: interview, to: S.end + 0.55, fadeIn: 0.45, fadeOut: 0.1, opaque: true, render: (t) => <Interview t={t - interview} /> });
    p.screens.push(
      { at: S.start - 1.5, still: "proc" },
      { at: click - HOVER, still: "proc-hover-interview" },
      { at: click + 0.15, still: "modal" },
    );
    p.cams.push(
      { at: S.start - 1.5, ...REST, dur: 0.01 },
      { at: w("a conversation"), x: 1500, y: 170, s: 1.7 },
      { at: click + 0.15, x: 960, y: 540, s: 1.4 },
    );
    p.cursor.push(
      { at: S.start + 0.3, x: 1100, y: 600, hide: false, dur: 0.01 },
      { at: click - CLICK, ...center(B.interview), click: true },
    );
    p.highlights.push({ from: w("a conversation") + 0.2, to: click, box: B.interview });
  },

  "s-voices": ({ S, w, p }) => {
    const o = S.start;
    const handoff = w("it all becomes");
    // The overview card has settled in the centre; the app takes over from it.
    const uiAt = handoff + 1.5;
    const cues = {
      speak: w("Everyone sees") - o,
      agree: w("where people agree") - o,
      differ: w("where they differ") - o,
      single: w("only one person") - o,
      links: w("links back") - o,
      overview: handoff - o,
    };
    p.overlays.push({ ...explainer(S, (t) => <Voices t={t} cues={cues} />, uiAt), fadeOut: 0.6 });
    // Under the explainer: the real overview's evidence, already framed.
    p.screens.push({ at: S.start + 0.6, still: "ov-evidence" });
    p.cams.push({ at: S.start + 0.6, x: 1010, y: 455, s: 2, dur: 0.01 });
    p.cursor.push({ at: S.start + 0.6, x: 1700, y: 760, dur: 0.01 });
    p.highlights.push(
      { from: uiAt + 0.3, to: S.end - 0.2, box: { ...B.sources, y: B.corroborated.y, h: B.sources.y + B.sources.h - B.corroborated.y }, pad: 12 },
      { from: uiAt + 0.5, to: S.end - 0.2, box: B.corroborated, ring: true },
    );
    p.chapters.push({ at: uiAt, label: "Overview" });
  },

  "s-flow": ({ S, w, p }) => {
    const flowClick = Math.max(S.start + 0.15 + CLICK, w("Process Flow", "end") + 0.05);
    const pan = Math.max(w("every step"), flowClick + 0.9);
    const bott = w("bottlenecks flagged");
    const panDur = Math.max(2, bott - pan - 0.35);
    const panned = Math.max(bott - 0.3, pan + panDur);
    const insightsClick = Math.max(w("pulls out") + 0.05, panned + 1.4);
    // The flow is panned by dragging from here, as capture.mjs did.
    const canvas = st.flow.canvas!;
    const drag = { x: canvas.x + canvas.w * 0.75, y: canvas.y + canvas.h * 0.25 };
    p.screens.push(
      { at: flowClick - HOVER, still: "ov-hover-flow" },
      { at: flowClick + 0.15, still: "flow" },
      { at: pan, seq: "flow_pan", dur: panDur },
      { at: panned, still: "flow-panned" },
      { at: insightsClick - HOVER, still: "flow-hover-insights" },
      { at: insightsClick + 0.15, still: "insights" },
    );
    p.cams.push(
      { at: S.start, ...REST },
      { at: panned - 0.1, ...center(B.flowNode), s: 2.5, dur: 0.68 },
      { at: insightsClick - CLICK - 0.3, ...REST },
      { at: Math.max(w("the findings") - 0.2, insightsClick + 0.3), ...center(B.findings), s: 1.35 },
    );
    p.cursor.push(
      { at: flowClick - CLICK, ...center(B.tabFlow), click: true },
      { at: pan - 0.5, ...drag },
      { at: pan - 0.05, ...drag, dur: 0.05, click: true },
      // Drag the canvas: the pointer travels with the frames, on the same curve.
      { at: pan, x: drag.x - 1500, y: drag.y, dur: panDur, curve: ease },
      { at: panned, x: 1120, y: 770, dur: 0.6 },
      { at: insightsClick - CLICK, ...center(B.tabInsights), click: true },
      { at: insightsClick + 0.4, x: 1300, y: 880 },
    );
    p.highlights.push(
      { from: panned + 0.2, to: insightsClick - CLICK - 0.2, box: B.bottleneckTag, ring: true },
      { from: panned + 0.2, to: insightsClick - CLICK - 0.2, box: B.flowNode, pad: 6 },
      { from: Math.max(w("the findings"), insightsClick + 0.4), to: S.end - 0.1, box: B.findings },
    );
    p.chapters.push({ at: flowClick, label: "Process Flow" }, { at: insightsClick, label: "Insights" });
  },

  "s-recs": ({ S, w, p }) => {
    const recsClick = Math.max(S.start + 0.15 + CLICK, w("Recommendations", "end") + 0.05);
    // Lanes lifts the recommendation's "What to change" into one card per part, then settles.
    // The captured recommendation has People and Systems parts, and an AI change as its next
    // step; the cards paraphrase the page behind them.
    const rec = {
      title: manifest.recTitle ?? "Standardise report and tracking templates for each training type",
      parts: {
        people: "Pick a template for the training type",
        systems: "Keep one approved set in a shared folder",
        ai: "Next, draft the feedback report",
      },
    };
    const o = w("and spells out") - 0.2;
    const lanes = {
      lift: 0.2,
      people: w("for people") - o,
      systems: w("in your systems") - o,
      ai: w("with AI") - o,
      settle: w("with AI", "end") + 0.4 - o,
    };
    const lanesEnd = o + lanes.settle + 0.9;
    const pilot = Math.max(w("small pilot"), lanesEnd - 0.3);
    const planAt = Math.max(w("a change plan"), pilot + 1.0);
    const copyClick = Math.max(w("copy and share") + 0.15, planAt + 0.6);
    p.screens.push(
      { at: recsClick - HOVER, still: "insights-hover-recommendations" },
      { at: recsClick + 0.15, still: "recs" },
      // Scrolled down to "What to change" while Lanes covers the page.
      { at: w("for people"), seq: "recs_scroll", dur: 1.2 },
      { at: w("for people") + 1.3, still: "recs-plan" },
      { at: copyClick - HOVER, still: "recs-hover-copy" },
      { at: copyClick + 0.1, still: "recs-copied" },
    );
    p.cams.push(
      { at: S.start, ...REST },
      { at: w("highest value") - 0.3, x: 900, y: 520, s: 1.35 },
      { at: w("quotes the contributors") - 0.3, ...center(B.recQuotes), s: 1.5 },
      { at: w("for people") + 1.4, ...center(B.tryIt), s: 1.45 },
      // The plan is at the foot of the page: zoom close enough to lift it above the chapter bar.
      { at: planAt - 0.2, x: center(B.plan).x, y: 860, s: 2.24 },
    );
    p.cursor.push(
      { at: recsClick - CLICK, ...center(B.tabRecommendations), click: true },
      { at: w("Each one") - 0.3, x: 1760, y: 700 },
      { at: copyClick - CLICK, ...center(B.copy), click: true },
    );
    p.highlights.push(
      { from: w("highest value"), to: w("Each one") - 0.1, box: B.recList, pad: 0 },
      { from: w("quotes the contributors"), to: o, box: B.recQuotes },
      { from: pilot, to: planAt - 0.1, box: B.tryIt },
      { from: planAt, to: S.end - 0.1, box: B.plan },
    );
    p.overlays.push({
      from: o,
      to: lanesEnd,
      fadeIn: 0.01,
      fadeOut: 0.01,
      opaque: false,
      depth: (t) => prog(t, o + lanes.lift, 0.6) * (1 - prog(t, o + lanes.settle, 0.9)),
      render: (t) => <Lanes t={t - o} cues={lanes} overlay title={rec.title} parts={rec.parts} />,
    });
    p.chapters.push({ at: recsClick, label: "Recommendations" });
  },

  "s-ask": ({ S, w, p }) => {
    // Ctrl K on the recommendation, the question typed word by word, its Ask row, AskFabric
    // with the question filled in, Send, a moment of reading, then the answer and its sources.
    const ctrlK = S.start + 0.3;
    const typedAt = Math.max(w("just ask", "end"), ctrlK + 1.8);
    const enter = typedAt + 0.5;
    const sendClick = enter + 1.0;
    const answerAt = Math.max(w("in plain language"), sendClick + 1.4);
    const sourcesAt = Math.max(w("every claim", "end"), answerAt + 3.5);
    const chip = ask.states["ask-answer-top"].chip1!;
    const question = ask.states["ask-answer-top"].question!;
    const answer = { x: A.sources.x, y: question.y, w: A.sources.w, h: chip.y + chip.h - question.y + 25 };
    const keyTimes = Array.from({ length: ask.typed }, (_, i) => ctrlK + 0.35 + (i * (typedAt - ctrlK - 0.35)) / (ask.typed - 1));
    p.screens.push(
      { at: ctrlK + 0.1, still: "cap-ask/ask-cmdk-0" },
      ...keyTimes.map((at, i) => ({ at, still: i === ask.typed - 1 ? "cap-ask/ask-cmdk" : `cap-ask/ask-cmdk-${i + 1}` })),
      { at: enter + 0.1, still: "cap-ask/ask-composer" },
      { at: sendClick - HOVER, still: "cap-ask/ask-composer-hover" },
      { at: sendClick + 0.1, seq: "ask_think", dur: answerAt - sendClick - 0.2 },
      { at: answerAt, still: "cap-ask/ask-answer-top" },
      { at: sourcesAt, still: "cap-ask/ask-answer" },
    );
    p.keys.push(...keyTimes, enter);
    p.keycaps.push({ from: ctrlK, to: typedAt });
    p.cams.push(
      { at: S.start, ...REST },
      { at: ctrlK - 0.1, x: 960, y: 280, s: 2.15 },
      { at: enter + 0.1, ...REST },
      { at: answerAt - 0.35, x: center(answer).x, y: 245, s: 2.48, dur: 0.65 },
      { at: sourcesAt - 0.12, ...center(A.sources), s: 2.35, dur: 0.45 },
    );
    p.cursor.push(
      { at: sendClick - CLICK, ...center(A.send), click: true },
      { at: sendClick + 0.4, x: 1750, y: 800 },
    );
    p.highlights.push(
      { from: typedAt, to: enter, box: A.askRow, pad: 2 },
      { from: answerAt + 0.15, to: sourcesAt - 0.05, box: answer, pad: 10 },
      { from: w("a source for every claim"), to: sourcesAt - 0.1, box: chip, pad: 4, ring: true },
      { from: sourcesAt + 0.25, to: S.end - 0.45, box: A.sources, pad: 10 },
    );
    p.chapters.push({ at: ctrlK, label: "AskFabric" });
  },

  "f-assistants": ({ S, w, p }) => {
    const o = S.start;
    const cues = { fabric: w("And Fabric goes") - o, claude: w("Claude") - o, copilot: w("Copilot Studio") - o, sources: w("same sources") - o };
    p.overlays.push(explainer(S, (t) => <Assistants t={t} cues={cues} />, S.end + 0.65));
  },

  "t-close": ({ S, w, p }) => {
    const hit = w("hit Start");
    const endCard = w("We'll take care") - 0.15;
    p.screens.push({ at: S.start - 0.3, still: "proc" }, { at: hit + 0.45, still: "proc-hover-interview" });
    p.cams.push({ at: S.start - 0.3, ...REST, dur: 0.01 }, { at: hit - 0.3, x: 1330, y: 160, s: 2 });
    p.cursor.push(
      { at: S.start - 0.3, x: 1100, y: 600, dur: 0.01 },
      { at: hit - 0.2, ...center(B.interview) },
      { at: endCard, ...center(B.interview), hide: true },
    );
    p.highlights.push({ from: hit, to: endCard + 0.3, box: B.interview });
    const words: TitleWord[] = [
      { text: "Pick a process.", at: endCard + 0.5 },
      { text: "Start AI interview.", at: endCard + 0.85, color: C.accent },
      { text: "Just talk.", at: endCard + 1.2 },
    ];
    p.overlays.push({ from: endCard, to: Infinity, fadeIn: 0.8, fadeOut: 1, opaque: true, render: (t) => <TitleCard t={t} t0={endCard} kicker="Your turn" words={words} /> });
    p.chromeTo = S.start - 0.28;
  },

  "f-close": ({ S, w, p }) => {
    const words: TitleWord[] = [
      { text: "Capture how work really happens,", at: w("Capture how") },
      { text: "and find the changes worth making.", at: w("and find"), color: C.accent },
    ];
    p.overlays.push({
      from: S.start,
      to: Infinity,
      fadeIn: 0.6,
      fadeOut: 1,
      opaque: true,
      render: (t) => <TitleCard t={t} t0={S.start} words={words} footer={{ text: "Book a demo · bizfabric.ai", at: w("Book a demo") }} />,
    });
  },
};

const APP_SCENES = new Set(["t-workspace", "t-capture", "f-capture"]);
const byAt = <T extends { at: number }>(a: T, b: T) => a.at - b.at;

export function makePlan(cut: CutId): Plan {
  const tl = makeTimeline(cut);
  const p: Plan = {
    cut,
    tl,
    screens: [],
    cams: [],
    cursor: [{ at: 0, x: 1100, y: 700, hide: true }],
    highlights: [],
    overlays: [],
    keys: [],
    keycaps: [],
    chapters: [],
    appAt: tl.scenes[tl.order.find((id) => APP_SCENES.has(id))!].start,
    chromeTo: tl.total,
    poster: 1,
  };
  tl.order.forEach((id, i) => {
    const build = SCENES[id];
    if (!build) throw new Error(`No scene plan for ${id}`);
    const S = tl.scenes[id];
    build({ S, w: (phrase, edge) => tl.w(id, phrase, edge), prev: tl.scenes[tl.order[i - 1]], next: tl.scenes[tl.order[i + 1]], p });
  });
  if (cut !== "tour") p.chapters = [];
  // Scenes add keyframes for their own entry state before their own start, so sort.
  // Draw rings on top of their parent focus, independent of scene order.
  p.highlights.sort((a, b) => Number(!!a.ring) - Number(!!b.ring));
  p.screens.sort(byAt);
  p.cams.sort(byAt);
  p.cursor.sort(byAt);
  p.overlays.sort((a, b) => a.from - b.from);
  return p;
}

const cache: Partial<Record<CutId, Plan>> = {};
export const getPlan = (cut: CutId) => (cache[cut] ??= makePlan(cut));
