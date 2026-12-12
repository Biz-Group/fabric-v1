// S2, "Many voices, one picture": four contributors each describe part of the same process;
// their accounts line up into one overview drawn like the app's Evidence alignment section
// (finding, evidence badge, source chips), with a line from every finding back to the people
// who said it. Ends with the overview card alone in the centre, ready to hand over to the real
// Overview capture.
//
// The contributors are fictional initials and the process is a generic one: no real names
// or tenant content appear in an explainer.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, backdrop, card, Cues, fontFamily, label, lerp, prog, withDefaults } from "./theme";
import { Avatar, Pill, SourceChip, Tone } from "./ui";

type K = "speak" | "agree" | "differ" | "single" | "links" | "overview";
export const VOICES_SECONDS = 16;
const DEFAULTS: Cues<K> = { speak: 0.4, agree: 4, differ: 6.8, single: 9.4, links: 11.6, overview: 13.8 };

const PEOPLE = [
  { initials: "AK", said: "Everything lands in the finance inbox first." },
  { initials: "RM", said: "Invoices come into the shared inbox, then I log them." },
  { initials: "JS", said: "From the inbox, approval usually takes a day." },
  { initials: "NL", said: "Approval can take a week. Over budget, the director signs." },
];
const P_X = 110;
const P_W = 640;
const P_H = 124;
const pTop = (i: number) => 196 + i * 178;
const pMidY = (i: number) => pTop(i) + P_H / 2;

type Finding = {
  cue: "agree" | "differ" | "single";
  text: string;
  badge: string;
  tone: Tone;
  from: number[];
  body?: string;
};
const FINDINGS: Finding[] = [
  { cue: "agree", text: "Invoices arrive in the shared finance inbox", badge: "Corroborated · 3 contributors", tone: "success", from: [0, 1, 2] },
  { cue: "differ", text: "How long approval takes", badge: "Accounts differ", tone: "warning", from: [2, 3], body: "One account says about a day; another, up to a week." },
  { cue: "single", text: "Over-budget invoices need the director's sign-off", badge: "Single source", tone: "neutral", from: [3] },
];

const CARD = { x: 880, y: 156, w: 930, h: 768 };
const ROW_TOP = [146, 352, 594]; // inside the card
const ROW_H = [190, 226, 150];
const rowMidY = (i: number) => CARD.y + ROW_TOP[i] + 40;

export const Voices: React.FC<{ t: number; cues?: Partial<Cues<K>> }> = ({ t, cues }) => {
  const q = withDefaults(DEFAULTS, cues);
  // Hand-off: the people fade first, then the card glides to the centre of the frame, so it
  // never slides across their accounts.
  const out = prog(t, q.overview, 0.6);
  const move = prog(t, q.overview + 0.35, 1.1);
  const linkPulse = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - q.links) / 1.4)) * Math.PI));
  const shift = { x: lerp(0, 960 - (CARD.x + CARD.w / 2), move), s: lerp(1, 1.04, move) };

  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop }}>
      <div style={{ position: "absolute", inset: 0, opacity: 1 - out }}>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          {FINDINGS.map((f, fi) =>
            f.from.map((pi) => {
              const p = prog(t, q[f.cue] + 0.35, 0.7);
              if (p < 0.002) return null;
              const x1 = P_X + P_W;
              const y1 = pMidY(pi);
              const x2 = CARD.x;
              const y2 = rowMidY(fi);
              const mx = (x1 + x2) / 2;
              const len = 300;
              return (
                <g key={`${fi}-${pi}`}>
                  <path
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={C.accent}
                    strokeWidth={3 + linkPulse * 1.5}
                    strokeLinecap="round"
                    strokeDasharray={`${len * p} ${len}`}
                    opacity={0.75 + linkPulse * 0.25}
                  />
                  <circle cx={x1} cy={y1} r={6} fill={C.surface} stroke={C.accent} strokeWidth={2.5} opacity={p} />
                </g>
              );
            }),
          )}
        </svg>
        {PEOPLE.map((person, i) => (
          <Person key={i} i={i} t={t} at={q.speak + i * 0.55} glow={linkPulse} {...person} />
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: CARD.x,
          top: CARD.y,
          width: CARD.w,
          height: CARD.h,
          ...card,
          opacity: prog(t, q.speak + 0.8, 0.7),
          transform: `translateX(${shift.x}px) scale(${shift.s})`,
          padding: "34px 40px",
        }}
      >
        <div style={{ ...label, fontSize: 18 }}>Overview · Evidence alignment</div>
        <div style={{ fontSize: 38, fontWeight: 600, color: C.fg, marginTop: 8, letterSpacing: "-0.01em" }}>Supplier invoices</div>
        {FINDINGS.map((f, i) => (
          <Row key={i} i={i} t={t} f={f} at={q[f.cue]} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Person: React.FC<{ i: number; t: number; at: number; glow: number; initials: string; said: string }> = ({ i, t, at, glow, initials, said }) => {
  const p = prog(t, at, 0.6);
  return (
    <div
      style={{
        position: "absolute",
        left: P_X,
        top: pTop(i),
        width: P_W,
        height: P_H,
        ...card,
        borderColor: glow > 0.3 ? C.accentBorder : C.border,
        display: "flex",
        alignItems: "center",
        gap: 22,
        padding: "0 28px",
        opacity: p,
        transform: `translateX(${(1 - p) * -18}px)`,
      }}
    >
      <Avatar initials={initials} size={68} />
      <div style={{ fontSize: 26, lineHeight: 1.32, color: C.fg }}>“{said}”</div>
    </div>
  );
};

const Row: React.FC<{ i: number; t: number; f: Finding; at: number }> = ({ i, t, f, at }) => {
  const p = prog(t, at, 0.6);
  const badge = prog(t, at + 0.45, 0.5);
  const chips = prog(t, at + 0.75, 0.5);
  return (
    <div
      style={{
        position: "absolute",
        left: 40,
        right: 40,
        top: ROW_TOP[i],
        height: ROW_H[i],
        borderTop: `1.5px solid ${C.border}`,
        paddingTop: 22,
        boxSizing: "border-box",
        opacity: p,
        transform: `translateY(${(1 - p) * 12}px)`,
      }}
    >
      <div style={{ fontSize: 30, fontWeight: 600, color: C.fg, lineHeight: 1.25 }}>{f.text}</div>
      {f.body && <div style={{ fontSize: 24, color: C.muted, marginTop: 8, lineHeight: 1.4 }}>{f.body}</div>}
      <div style={{ display: "flex", gap: 12, marginTop: 16, alignItems: "center" }}>
        <Pill tone={f.tone} icon="shieldCheck" size={20} style={{ opacity: badge, transform: `scale(${lerp(0.9, 1, badge)})`, transformOrigin: "left center" }}>
          {f.badge}
        </Pill>
        {f.from.map((pi) => (
          <SourceChip key={pi} name={PEOPLE[pi].initials} style={{ opacity: chips, fontSize: 20, padding: "6px 14px" }} />
        ))}
      </div>
    </div>
  );
};
