// Renders either cut from its plan: the captured app on a camera, cursor and focus, with the
// explainers, title cards and stand-ins drawn over it.
import React from "react";
import { AbsoluteFill, Html5Audio, Img, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { C, SHADOW, backdrop, clamp01, ease, fontFamily, glide } from "../explainers/theme";
import { Cam, CLICK, Cur, getPlan, Hl, Plan, Screen, SEQUENCES } from "./plan";
import { CutId, FPS, spoken } from "./timeline";

// Match the narration levels across recording sessions (dB).
const voiceGainDb: Record<string, number> = { "t-welcome": -1.3, "t-capture": -1.6, "t-close": -2.35, "s-recs": -0.4 };
const BASE = 0.9; // app window scale when the camera is at rest
const NAVY = (a: number) => `rgba(1,69,116,${a})`;
const INK = (a: number) => `rgba(10,10,10,${a})`;
// Cursor: a critically damped spring, quick off the mark and easing into the target like a hand.
const flick = (p: number) => spring({ frame: p * 30, fps: 30, config: { damping: 20, stiffness: 100 }, durationInFrames: 30 });

function keyframed<T extends { at: number; dur?: number; curve?: (p: number) => number }>(
  list: T[],
  t: number,
  pick: (k: T) => number[],
  defaultDur: number,
  curve: (p: number) => number,
): number[] {
  let v = pick(list[0]);
  for (const k of list) {
    if (k.at > t) break;
    const p = (k.curve ?? curve)(clamp01((t - k.at) / (k.dur ?? defaultDur)));
    const to = pick(k);
    v = v.map((a, i) => a + (to[i] - a) * p);
  }
  return v;
}

function camera(cams: Cam[], t: number) {
  if (!cams.length) return { x: 960, y: 540, k: BASE };
  // Zoom is interpolated in log space so a zoom feels even rather than rushing at the end.
  const [x0, y0, ls] = keyframed(cams, t, (k) => [k.x, k.y, Math.log(k.s)], 0.9, glide);
  const k = BASE * Math.exp(ls);
  const clamp = (v: number, half: number, size: number) => (k <= 1 ? size / 2 : Math.min(size - half / k, Math.max(half / k, v)));
  return { x: clamp(x0, 960, 1920), y: clamp(y0, 540, 1080), k };
}

// Where the app window sits on screen: the camera plus its first rise into view.
function view(p: Plan, t: number) {
  const { x, y, k } = camera(p.cams, t);
  const appIn = ease(clamp01((t - (p.appAt - 0.4)) / 1.1));
  return { x, y, k, appIn, scale: k * (0.78 + 0.22 * appIn), dy: (1 - appIn) * 120 };
}

function cursorAt(cursor: Cur[], t: number) {
  const [x, y] = keyframed(cursor, t, (c) => [c.x, c.y], CLICK, flick);
  // Bow each move slightly, as a wrist would, instead of travelling in a ruler-straight line.
  const k = cursor.findLast((c) => c.at <= t);
  const i = k ? cursor.indexOf(k) : -1;
  if (i <= 0 || k!.curve) return { x, y };
  const pr = clamp01((t - k!.at) / (k!.dur ?? CLICK));
  const [fx, fy] = keyframed(cursor, k!.at, (c) => [c.x, c.y], CLICK, flick);
  const bow = 0.08 * Math.sin(Math.PI * pr);
  return { x: x - (k!.y - fy) * bow, y: y + (k!.x - fx) * bow };
}

const AppScreen: React.FC<{ screens: Screen[]; t: number }> = ({ screens, t }) => {
  if (!screens.length) return null;
  const idx = screens.findLastIndex((s) => s.at <= t);
  const layers = [screens[Math.max(0, idx - 1)], screens[Math.max(0, idx)]];
  const srcOf = (s: Screen) => {
    if (s.still) return s.still.includes("/") ? `${s.still}.jpg` : `cap/${s.still}.jpg`;
    const frames = SEQUENCES[s.seq!];
    const pr = ease(clamp01((t - s.at) / (s.dur ?? 1)));
    return frames[Math.round(pr * (frames.length - 1))];
  };
  const fade = idx < 0 ? 1 : clamp01((t - layers[1].at) / (layers[1].seq ? 0.09 : 0.115));
  return (
    <>
      {layers.map((s, i) => (
        <Img key={i} src={staticFile(srcOf(s))} style={{ position: "absolute", inset: 0, width: 1920, height: 1080, opacity: i === 0 ? 1 : fade }} />
      ))}
    </>
  );
};

const hlOpacity = (t: number, h: Hl) => ease(Math.min(clamp01((t - h.from) / 0.35), clamp01((h.to - t) / 0.35)));

// How far the rest of the screen recedes. Highlights that hand straight over to the next are
// merged into one span, so the page stays receded across the hand-over.
function focusSpans(highlights: Hl[]) {
  return highlights
    .filter((h) => !h.ring)
    .map((h) => [h.from, h.to])
    .sort((a, b) => a[0] - b[0])
    .reduce<number[][]>((spans, [from, to]) => {
      const last = spans.at(-1);
      if (last && from <= last[1] + 0.4) last[1] = Math.max(last[1], to);
      else spans.push([from, to]);
      return spans;
    }, []);
}

const overlayOpacity = (o: Plan["overlays"][number], t: number) => {
  if (t < o.from || t > o.to + o.fadeOut) return 0;
  const inP = o.fadeIn > 0 ? clamp01((t - o.from) / o.fadeIn) : 1;
  const outP = 1 - clamp01((t - o.to) / o.fadeOut);
  return ease(Math.min(inP, outP));
};

// Depth of field: the target is a sharp copy of the screen, clipped to its box and lifted
// slightly off a blurred, washed-out page.
const Focus: React.FC<{ p: Plan; t: number; h: Hl }> = ({ p, t, h }) => {
  const o = hlOpacity(t, h);
  if (o <= 0) return null;
  const pad = h.pad ?? 6;
  const x = Math.max(0, h.box.x - pad),
    y = Math.max(0, h.box.y - pad);
  const r = { x, y, w: Math.min(1920, h.box.x + h.box.w + pad) - x, h: Math.min(1080, h.box.y + h.box.h + pad) - y };
  if (h.ring) {
    return (
      <div
        style={{
          position: "absolute",
          left: r.x,
          top: r.y,
          width: r.w,
          height: r.h,
          borderRadius: 8,
          boxShadow: `0 0 0 2px ${NAVY(0.8 * o)}, 0 0 0 6px ${NAVY(0.12 * o)}`,
        }}
      />
    );
  }
  return (
    <div
      style={{
        position: "absolute",
        left: r.x,
        top: r.y,
        width: r.w,
        height: r.h,
        borderRadius: 12,
        overflow: "hidden",
        background: "#fff",
        opacity: Math.min(1, o * 3),
        transform: `scale(${1 + 0.012 * o})`,
        boxShadow: `0 ${16 * o}px ${44 * o}px ${INK(0.16 * o)}, 0 0 0 1.5px ${NAVY(0.55 * o)}, 0 0 0 ${6 * o}px ${NAVY(0.08 * o)}`,
      }}
    >
      <div style={{ position: "absolute", left: -r.x, top: -r.y, width: 1920, height: 1080 }}>
        <AppScreen screens={p.screens} t={t} />
      </div>
    </div>
  );
};

const Cursor: React.FC<{ cursor: Cur[]; t: number; k: number }> = ({ cursor, t, k }) => {
  const { x, y } = cursorAt(cursor, t);
  const prev = cursor.findLast((c) => c.at <= t && c.hide !== undefined);
  const visible = prev?.hide === false;
  const o = visible ? clamp01((t - (prev?.at ?? 0)) / 0.3) : 1 - clamp01((t - (prev?.at ?? 0)) / 0.3);
  const clicks = cursor.filter((c) => c.click).map((c) => c.at + (c.dur ?? CLICK));
  const tc = clicks.findLast((c) => c <= t + 0.05);
  const since = tc === undefined ? 99 : t - tc;
  const press = since > -0.05 && since < 0.18 ? 0.82 : 1;
  const size = 1 / Math.sqrt(k);
  if (o <= 0) return null;
  return (
    <>
      {since >= 0 && since < 0.55 && (
        <div
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: 70 * size,
            height: 70 * size,
            marginLeft: -35 * size,
            marginTop: -35 * size,
            borderRadius: "50%",
            background: NAVY(0.24),
            transform: `scale(${0.2 + since * 1.6})`,
            opacity: 1 - since / 0.55,
          }}
        />
      )}
      <svg
        width={26}
        height={34}
        viewBox="0 0 26 34"
        style={{
          position: "absolute",
          left: x - 3 * size,
          top: y - 2 * size,
          opacity: o,
          transform: `scale(${press * size * 1.25})`,
          transformOrigin: "3px 2px",
          filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.35))",
        }}
      >
        <path d="M3 2 L3 26 L9.5 20 L14 31 L18.5 29 L14 18.5 L23 18.5 Z" fill={C.fg} stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </>
  );
};

const Keycaps: React.FC<{ p: Plan; t: number }> = ({ p, t }) => {
  const o = Math.max(0, ...p.keycaps.map((k) => Math.min(clamp01((t - k.from + 0.1) / 0.2), clamp01((k.to + 0.6 - t) / 0.3))));
  if (o <= 0) return null;
  const cap: React.CSSProperties = {
    padding: "14px 24px",
    borderRadius: 14,
    background: "#fff",
    border: `1.5px solid ${C.border}`,
    borderBottomWidth: 5,
    fontSize: 34,
    fontWeight: 600,
    color: C.fg,
    boxShadow: SHADOW,
  };
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 730,
        display: "flex",
        justifyContent: "center",
        gap: 14,
        opacity: o,
        transform: `translateY(${(1 - o) * 16}px)`,
      }}
    >
      <span style={cap}>Ctrl</span>
      <span style={{ ...cap, background: "transparent", border: "none", boxShadow: "none", padding: "14px 0" }}>+</span>
      <span style={cap}>K</span>
    </div>
  );
};

const ChapterBar: React.FC<{ p: Plan; t: number }> = ({ p, t }) => {
  if (!p.chapters.length) return null;
  const covered = Math.max(0, ...p.overlays.filter((o) => o.opaque).map((o) => overlayOpacity(o, t)));
  const o = Math.min(clamp01((t - p.appAt - 0.4) / 0.4), clamp01((p.chromeTo - t) / 0.4)) * (1 - covered);
  if (o <= 0) return null;
  const active = p.chapters.findLastIndex((c) => c.at <= t);
  if (active < 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 30,
        top: 19,
        opacity: o,
        background: "#102e42",
        borderRadius: 14,
        color: "white",
        fontSize: 27,
        fontWeight: 600,
        padding: "14px 24px",
        boxShadow: SHADOW,
        display: "flex",
        gap: 18,
        alignItems: "center",
      }}
    >
      <span style={{ color: "#b9d9e9", fontSize: 21, fontVariantNumeric: "tabular-nums" }}>
        {active + 1} / {p.chapters.length}
      </span>
      {p.chapters[active].label}
    </div>
  );
};

// Until a clip is voiced, its narration is shown on screen so the animatic can be read.
const PlaceholderCaption: React.FC<{ p: Plan; t: number }> = ({ p, t }) => {
  const s = p.tl.order.map((id) => p.tl.scenes[id]).find((s) => s.placeholder && t >= s.vo && t <= s.vo + s.dur + 0.3);
  if (!s) return null;
  const o = Math.min(clamp01((t - s.vo) / 0.25), clamp01((s.vo + s.dur + 0.3 - t) / 0.25));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: p.chapters.length ? 86 : 40, display: "flex", justifyContent: "center", opacity: o }}>
      <div
        style={{
          maxWidth: 1400,
          padding: "12px 22px",
          borderRadius: 12,
          background: INK(0.78),
          color: "#fff",
          fontSize: 24,
          lineHeight: 1.4,
          textAlign: "center",
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.6, marginRight: 12 }}>Voice pending</span>
        {spoken(s.text)}
      </div>
    </div>
  );
};

// The app window and everything riding on it.
const Stage: React.FC<{ p: Plan; t: number; spans: number[][] }> = ({ p, t, spans }) => {
  const v = view(p, t);
  if (v.appIn <= 0) return null;
  const hlDepth = Math.max(0, ...spans.map(([from, to]) => ease(Math.min(clamp01((t - from) / 0.35), clamp01((to - t) / 0.5)))));
  const overDepth = Math.max(0, ...p.overlays.filter((o) => o.depth && t >= o.from && t <= o.to).map((o) => o.depth!(t)));
  const depth = Math.max(hlDepth, overDepth);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        transformOrigin: "0 0",
        transform: `translate(960px, ${540 + v.dy}px) perspective(2200px) rotateX(${(1 - v.appIn) * 14}deg) scale(${v.scale}) translate(${-v.x}px, ${-v.y}px)`,
        opacity: v.appIn,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 18,
          overflow: "hidden",
          background: "#fff",
          boxShadow: `0 40px 90px ${INK(0.2)}, 0 0 0 1px ${INK(0.08)}`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, filter: depth > 0 ? `blur(${3.5 * depth}px)` : undefined }}>
          <AppScreen screens={p.screens} t={t} />
        </div>
        {depth > 0 && <div style={{ position: "absolute", inset: 0, background: "#efefee", opacity: 0.32 * depth }} />}
      </div>
      {p.highlights.map((h, i) => (
        <Focus key={i} p={p} t={t} h={h} />
      ))}
      <Cursor cursor={p.cursor} t={t} k={v.k} />
    </div>
  );
};

export const Cut: React.FC<{ cut: CutId }> = ({ cut }) => {
  const p = getPlan(cut);
  const t = useCurrentFrame() / FPS;
  const spans = React.useMemo(() => focusSpans(p.highlights), [p]);
  // Sound: a soft click on every mouse click, a quiet key tap per keystroke (three variants in
  // turn, from sfx.mjs), and a breath of air on the larger camera moves only.
  const sfx = React.useMemo(
    () => [
      ...p.cursor.filter((c) => c.click).map((c) => ({ at: c.at + (c.dur ?? CLICK), src: "sfx/click.wav", volume: 0.145 })),
      ...p.keys.map((at, i) => ({ at, src: `sfx/key${(i % 3) + 1}.wav`, volume: 0.43 + 0.04 * ((i * 7) % 3) })),
      ...p.cams
        .filter((c, i) => i > 0 && (c.dur ?? 1) > 0.1 && Math.log(c.s / p.cams[i - 1].s) > 0.3)
        .filter((c, i, list) => i === 0 || c.at - list[i - 1].at > 2.5)
        .map((c) => ({ at: c.at, src: "sfx/whoosh.wav", volume: 0.045 })),
    ],
    [p],
  );
  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop }}>
      <Stage p={p} t={t} spans={spans} />
      <Keycaps p={p} t={t} />
      {[...p.overlays.filter((o) => !o.top), ...p.overlays.filter((o) => o.top)].map((o, i) => {
        const op = overlayOpacity(o, t);
        return op > 0 ? (
          <AbsoluteFill key={i} style={{ opacity: op }}>
            {o.render(t)}
          </AbsoluteFill>
        ) : null;
      })}
      <ChapterBar p={p} t={t} />
      <PlaceholderCaption p={p} t={t} />
      {p.tl.order
        .filter((id) => !p.tl.scenes[id].placeholder)
        .map((id) => {
          const s = p.tl.scenes[id];
          return (
            <Sequence key={id} from={Math.round(s.vo * FPS)} durationInFrames={Math.ceil(s.dur * FPS)}>
              <Html5Audio volume={Math.pow(10, (voiceGainDb[id] ?? 0) / 20)} src={staticFile(`vo2/${id}.mp3`)} />
            </Sequence>
          );
        })}
      {sfx.map((s, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(s.at * FPS))} durationInFrames={FPS}>
          <Html5Audio src={staticFile(s.src)} volume={s.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const cutFrames = (cut: CutId) => Math.ceil(getPlan(cut).tl.total * FPS);
