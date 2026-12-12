// S1, "The loop": Capture → Understand → Map → Improve → Ask on a ring, each station marked
// with the icon the app uses for it (Contributions' mic, Overview's page, Process Flow's branch,
// Recommendations' bulb, AskFabric's sparkles). The overview in the middle comes into focus as
// the stations light, and again on a second turn as one more interview arrives.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, SHADOW, backdrop, card, clamp01, Cues, ease, fontFamily, label, lerp, prog, withDefaults } from "./theme";
import { Icon, IconName, Pill } from "./ui";

type K = "capture" | "understand" | "map" | "improve" | "ask" | "sharper";
export const LOOP_SECONDS = 16;
const DEFAULTS: Cues<K> = { capture: 1.6, understand: 4.2, map: 6.6, improve: 8.6, ask: 11, sharper: 13 };

const CX = 960;
const CY = 574;
const R = 330;
const NODE = 136;

const STATIONS: { id: Exclude<K, "sharper">; label: string; icon: IconName }[] = [
  { id: "capture", label: "Capture", icon: "mic" },
  { id: "understand", label: "Understand", icon: "fileText" },
  { id: "map", label: "Map", icon: "gitBranch" },
  { id: "improve", label: "Improve", icon: "lightbulb" },
  { id: "ask", label: "Ask", icon: "sparkles" },
];

const angleOf = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / STATIONS.length;
const posOf = (i: number) => ({ x: CX + R * Math.cos(angleOf(i)), y: CY + R * Math.sin(angleOf(i)) });

export const Loop: React.FC<{ t: number; cues?: Partial<Cues<K>> }> = ({ t, cues }) => {
  const q = withDefaults(DEFAULTS, cues);
  const on = STATIONS.map((s) => prog(t, q[s.id], 0.5));
  const lit = on.reduce((a, b) => a + b, 0); // 0..5
  // Second turn: a marker runs the ring once more, from Ask back round to Capture.
  const turn = clamp01((t - q.sharper) / 2.2);
  const sharp = clamp01(lit / 5) * 0.75 + ease(turn) * 0.25; // 0..1, how clear the picture is

  const ringIn = prog(t, 0.1, 1.1);
  const circ = 2 * Math.PI * R;

  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop }}>
      <Heading t={t} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <circle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke="#d0d0d0"
          strokeWidth={3}
          strokeDasharray={`${circ * ringIn} ${circ}`}
          transform={`rotate(-90 ${CX} ${CY})`}
        />
        {STATIONS.map((_, i) => {
          // Arc from station i to i+1, lit once station i+1 lights (the last arc on the second turn).
          const p = i < STATIONS.length - 1 ? on[i + 1] : ease(turn);
          // A zero-length dash still draws a round cap, a stray dot on every unlit station.
          if (p < 0.002) return null;
          const seg = circ / STATIONS.length;
          return (
            <circle
              key={i}
              cx={CX}
              cy={CY}
              r={R}
              fill="none"
              stroke={C.accent}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={`${seg * p} ${circ}`}
              transform={`rotate(${(angleOf(i) * 180) / Math.PI} ${CX} ${CY})`}
            />
          );
        })}
        {turn > 0 && turn < 1 && <Runner turn={turn} />}
      </svg>
      <Picture t={t} sharp={sharp} turn={turn} />
      {STATIONS.map((s, i) => (
        <Station key={s.id} i={i} on={on[i]} appear={prog(t, 0.25 + i * 0.12, 0.6)} label={s.label} icon={s.icon} />
      ))}
    </AbsoluteFill>
  );
};

const Heading: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 0, 0.7);
  return (
    <div style={{ position: "absolute", top: 44, width: "100%", textAlign: "center", ...label, fontSize: 22, opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}>
      How Fabric works
    </div>
  );
};

// A marker that travels the ring on the second turn: a crisp navy dot in a tinted ring.
const Runner: React.FC<{ turn: number }> = ({ turn }) => {
  const a = angleOf(STATIONS.length - 1) + ease(turn) * ((2 * Math.PI) / STATIONS.length);
  const x = CX + R * Math.cos(a);
  const y = CY + R * Math.sin(a);
  return (
    <g>
      <circle cx={x} cy={y} r={17} fill={C.accentSubtle} stroke={C.accentBorder} strokeWidth={2} />
      <circle cx={x} cy={y} r={8} fill={C.accent} />
    </g>
  );
};

const Station: React.FC<{ i: number; on: number; appear: number; label: string; icon: IconName }> = ({ i, on, appear, label: text, icon }) => {
  const { x, y } = posOf(i);
  const out = { x: Math.cos(angleOf(i)), y: Math.sin(angleOf(i)) };
  // Side stations: the label sits beside the node, aligned away from it; top and bottom: centred.
  const side = Math.abs(out.x) > 0.5 ? Math.sign(out.x) : 0;
  const lx = side ? x + side * (NODE / 2 + 24) : x;
  const ly = side ? y : y + out.y * (NODE / 2 + 40);
  const pop = on > 0 && on < 1 ? Math.sin(on * Math.PI) * 0.05 : 0;
  const lit = on > 0.5;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - NODE / 2,
          top: y - NODE / 2,
          width: NODE,
          height: NODE,
          borderRadius: NODE / 2,
          background: C.surface,
          border: `${lerp(1.5, 3, on)}px solid ${lit ? C.accent : C.border}`,
          boxShadow: SHADOW,
          boxSizing: "border-box",
          opacity: appear,
          transform: `scale(${lerp(0.85, 1, appear) * (1 + pop)})`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: 42,
            background: lit ? C.accentSubtle : C.subtle,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={46} color={lit ? C.accent : C.faint} stroke={1.75} />
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: side === 1 ? lx : side === -1 ? lx - 280 : lx - 140,
          top: ly - 21,
          width: 280,
          textAlign: side === 1 ? "left" : side === -1 ? "right" : "center",
          fontSize: 34,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          color: lit ? C.fg : C.muted,
          opacity: appear,
        }}
      >
        {text}
      </div>
    </>
  );
};

// The picture of the work: a small overview whose findings come into focus.
const Picture: React.FC<{ t: number; sharp: number; turn: number }> = ({ t, sharp, turn }) => {
  const appear = prog(t, 0.6, 0.8);
  const contributions = 3 + Math.round(clamp01(turn * 1.4));
  const bump = turn > 0 && turn < 1 ? Math.sin(Math.min(1, turn * 1.4) * Math.PI) : 0;
  const rows: { tone: "success" | "warning"; text: string; w: number }[] = [
    { tone: "success", text: "Corroborated", w: 0.9 },
    { tone: "warning", text: "Evidence gap", w: 0.64 },
    { tone: "success", text: "Corroborated", w: 0.78 },
  ];
  return (
    <div
      style={{
        position: "absolute",
        left: CX - 220,
        top: CY - 110,
        width: 440,
        height: 220,
        ...card,
        padding: "24px 28px",
        opacity: appear,
        transform: `scale(${lerp(0.92, 1, appear)})`,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ ...label, fontSize: 16 }}>Overview</div>
          <div style={{ fontSize: 26, fontWeight: 600, color: C.fg, marginTop: 4 }}>Supplier invoices</div>
        </div>
        <Pill tone="neutral" icon="mic" size={17} style={{ opacity: prog(t, 2.2, 0.5), transform: `scale(${1 + bump * 0.08})` }}>
          {contributions}
        </Pill>
      </div>
      <div style={{ marginTop: 18, filter: `blur(${(1 - sharp) * 6}px)`, opacity: lerp(0.4, 1, sharp) }}>
        {rows.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, marginTop: i === 0 ? 0 : 14 }}>
            <div style={{ height: 11, borderRadius: 6, background: "#dcdcdc", width: `${r.w * 52}%` }} />
            <Pill tone={r.tone} icon="shieldCheck" size={14} style={{ marginLeft: "auto" }}>
              {r.text}
            </Pill>
          </div>
        ))}
      </div>
    </div>
  );
};
