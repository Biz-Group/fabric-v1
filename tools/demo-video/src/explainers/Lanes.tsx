// S4 overlay, "People, systems and AI": over the real recommendation, its "What to change"
// lifts out and splits into one card per part, then settles back. With `overlay`, it draws on
// a canvas-coloured scrim so the captured page shows faintly behind it.
//
// Part tones match the app's recommendation list: People in success green, Systems and AI in
// info blue. The standalone example uses supplier invoices. Over a
// real recommendation, pass its own title and parts, so the overlay never contradicts the page
// behind it.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, backdrop, card, Cues, fontFamily, label, lerp, prog, withDefaults } from "./theme";
import { IconName, Pill, Tone } from "./ui";

type K = "lift" | "people" | "systems" | "ai" | "settle";
export const LANES_SECONDS = 7;
const DEFAULTS: Cues<K> = { lift: 0.2, people: 1.3, systems: 2.4, ai: 3.5, settle: 5.6 };

type Part = "people" | "systems" | "ai";
const STYLE: Record<Part, { label: string; tone: Tone; icon: IconName }> = {
  people: { label: "People", tone: "success", icon: "users" },
  systems: { label: "Systems", tone: "info", icon: "server" },
  ai: { label: "AI", tone: "info", icon: "sparkles" },
};
const EXAMPLE = {
  title: "One route for supplier invoices",
  parts: {
    people: "One named owner for every invoice",
    systems: "Straight from the inbox into the finance system",
    ai: "AI flags missing details on arrival",
  } as Partial<Record<Part, string>>,
};

const LANE_W = 470;
const GAP = 36;

export const Lanes: React.FC<{
  t: number;
  cues?: Partial<Cues<K>>;
  overlay?: boolean;
  /** The recommendation's title and its parts, keyed by kind. Parts it doesn't have are left out. */
  title?: string;
  parts?: Partial<Record<Part, string>>;
}> = ({ t, cues, overlay, title = EXAMPLE.title, parts = EXAMPLE.parts }) => {
  const q = withDefaults(DEFAULTS, cues);
  const lift = prog(t, q.lift, 0.6);
  const settle = prog(t, q.settle, 0.9);
  const vis = lift * (1 - settle);
  const shown = (["people", "systems", "ai"] as Part[]).filter((k) => parts[k]);
  const total = LANE_W * shown.length + GAP * (shown.length - 1);
  return (
    <AbsoluteFill style={{ fontFamily, background: overlay ? undefined : backdrop }}>
      {overlay && <AbsoluteFill style={{ background: "#efefee", opacity: 0.88 * vis }} />}
      <div
        style={{
          position: "absolute",
          top: 250,
          width: "100%",
          textAlign: "center",
          opacity: vis,
          transform: `translateY(${(1 - lift) * 16 + settle * 30}px)`,
        }}
      >
        <div style={label}>What to change</div>
        <div style={{ fontSize: 46, fontWeight: 600, color: C.fg, marginTop: 12, letterSpacing: "-0.02em" }}>{title}</div>
      </div>
      {shown.map((kind, i) => {
        const s = STYLE[kind];
        const p = prog(t, q[kind], 0.46);
        // Cards start stacked in the middle as one and slide out to their columns.
        const x = 960 - total / 2 + i * (LANE_W + GAP);
        return (
          <div
            key={kind}
            style={{
              position: "absolute",
              left: x,
              top: 440 + (1 - p) * 38,
              width: LANE_W,
              height: 236,
              ...card,
              padding: "30px 34px",
              borderTop: "6px solid " + (kind === "people" ? C.success : kind === "systems" ? C.info : C.handoff),
              opacity: vis * Math.min(1, p * 2),
              transform: `translateY(${settle * 30}px) scale(${lerp(0.96, 1, p)})`,
            }}
          >
            <Pill tone={s.tone} icon={s.icon} size={25}>
              {s.label}
            </Pill>
            <div style={{ fontSize: 35, lineHeight: 1.3, color: C.fg, marginTop: 24, fontWeight: 500 }}>{parts[kind]}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
