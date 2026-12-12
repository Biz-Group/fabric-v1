// M0, "The problem" (marketing film only): a tidy procedure document fades out of date while
// what people actually say about the work piles up around it.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, backdrop, card, Cues, fontFamily, label, lerp, prog, withDefaults } from "./theme";
import { Icon, Pill } from "./ui";

type K = "doc" | "heads" | "stale" | "exceptions";
export const PROBLEM_SECONDS = 9;
const DEFAULTS: Cues<K> = { doc: 0.2, heads: 1.8, stale: 4.2, exceptions: 6 };

// What the document doesn't say. The first group arrives on "heads", the rest on "exceptions".
const SAID: { text: string; x: number; y: number; group: "heads" | "exceptions" }[] = [
  { text: "Actually, we skip that step.", x: 1250, y: 200, group: "heads" },
  { text: "I just ask finance directly.", x: 1300, y: 380, group: "heads" },
  { text: "It depends who's in that week.", x: 170, y: 300, group: "heads" },
  { text: "That form? Nobody uses it now.", x: 1250, y: 640, group: "exceptions" },
  { text: "There's a workaround for that.", x: 150, y: 560, group: "exceptions" },
  { text: "Urgent ones skip the queue.", x: 240, y: 790, group: "exceptions" },
  { text: "Only two of us know how.", x: 1230, y: 830, group: "exceptions" },
];

export const Problem: React.FC<{ t: number; cues?: Partial<Cues<K>> }> = ({ t, cues }) => {
  const q = withDefaults(DEFAULTS, cues);
  const doc = prog(t, q.doc, 0.8);
  const stale = prog(t, q.stale, 1.2);
  const stamp = prog(t, q.stale + 0.6, 0.4);
  const counts = { heads: 0, exceptions: 0 };
  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop }}>
      <div
        style={{
          position: "absolute",
          left: 960 - 240,
          top: 150,
          width: 480,
          height: 700,
          ...card,
          borderRadius: 10,
          padding: "44px 46px",
          opacity: doc,
          transform: `translateY(${(1 - doc) * 20}px) rotate(${lerp(0, -1.5, stale)}deg)`,
        }}
      >
        {/* Only the page fades; the badge on top keeps its colour. */}
        <div style={{ opacity: lerp(1, 0.5, stale) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, ...label, fontSize: 18 }}>
            <Icon name="fileText" size={22} color={C.muted} />
            Procedure
          </div>
          <div style={{ fontSize: 36, fontWeight: 600, color: C.fg, marginTop: 12, lineHeight: 1.15 }}>Supplier invoices</div>
          <div style={{ fontSize: 20, color: C.muted, marginTop: 10 }}>Version 3 · Last reviewed 2022</div>
          {[1, 0.86, 0.94, 0.6, 0, 0.9, 0.78, 0.88, 0.5, 0, 0.92, 0.7].map((w, i) => (
            <div key={i} style={{ height: 11, borderRadius: 6, background: w ? "#dcdcdc" : "transparent", width: `${w * 100}%`, marginTop: i === 0 ? 38 : 20 }} />
          ))}
        </div>
        <Pill
          tone="warning"
          size={26}
          style={{
            position: "absolute",
            right: 40,
            bottom: 52,
            fontWeight: 600,
            opacity: stamp,
            transform: `rotate(-6deg) scale(${lerp(1.25, 1, stamp)})`,
          }}
        >
          Out of date
        </Pill>
      </div>
      {SAID.map((s, i) => {
        const at = q[s.group] + counts[s.group]++ * 0.45;
        const p = prog(t, at, 0.5);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: s.x,
              top: s.y,
              ...card,
              borderRadius: s.x < 960 ? "20px 20px 6px 20px" : "20px 20px 20px 6px",
              padding: "18px 26px",
              fontSize: 28,
              fontWeight: 500,
              color: C.fg,
              whiteSpace: "nowrap",
              opacity: p,
              transform: `translateY(${(1 - p) * 14}px) scale(${lerp(0.94, 1, p)})`,
            }}
          >
            “{s.text}”
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
