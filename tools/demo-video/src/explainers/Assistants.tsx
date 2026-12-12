// M6, "Fabric in Claude and Copilot Studio" (marketing film only). Fabric sends a card into
// two plain assistant panes, each answering a question with a numbered source.
//
// The panes are deliberately neutral (names in text, no logos, no imitation of either
// product's interface). What arrives in them is Fabric's own UI: badges, parts and sources.
// Example content continues the supplier-invoice story.
import React from "react";
import { AbsoluteFill } from "remotion";
import { C, backdrop, card, Cues, fontFamily, label, lerp, prog, withDefaults } from "./theme";
import { Icon, IconName, Pill, Wordmark } from "./ui";

type K = "fabric" | "claude" | "copilot" | "sources";
export const ASSISTANTS_SECONDS = 11;
const DEFAULTS: Cues<K> = { fabric: 0.3, claude: 2.8, copilot: 4.8, sources: 7.2 };

const SRC = { x: 120, y: 320, w: 480, h: 440 };
const PANES = [
  { cue: "claude" as const, name: "Claude", y: 200, question: "What slows down supplier invoices?", Answer: FlowAnswer },
  { cue: "copilot" as const, name: "Copilot Studio", y: 590, question: "What should we change first?", Answer: RecAnswer },
];
const PANE = { x: 820, w: 980, h: 290 };
const HOLDS: { icon: IconName; text: string }[] = [
  { icon: "gitBranch", text: "Process flows" },
  { icon: "fileText", text: "Overviews" },
  { icon: "lightbulb", text: "Recommendations" },
  { icon: "messageSquareText", text: "A source for every claim" },
];

export const Assistants: React.FC<{ t: number; cues?: Partial<Cues<K>> }> = ({ t, cues }) => {
  const q = withDefaults(DEFAULTS, cues);
  const src = prog(t, q.fabric, 0.8);
  const chips = prog(t, q.sources, 0.5);
  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop }}>
      <div
        style={{
          position: "absolute",
          left: SRC.x,
          top: SRC.y,
          width: SRC.w,
          height: SRC.h,
          ...card,
          padding: "40px 44px",
          opacity: src,
          transform: `translateY(${(1 - src) * 18}px)`,
        }}
      >
        <Wordmark size={68} />
        <div style={{ fontSize: 22, color: C.muted, marginTop: 14 }}>How your organisation works</div>
        {HOLDS.map((h, i) => (
          <div
            key={h.text}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginTop: i === 0 ? 32 : 16,
              fontSize: 25,
              color: C.fg,
              opacity: prog(t, q.fabric + 0.5 + i * 0.2, 0.5),
            }}
          >
            <Icon name={h.icon} size={26} color={i === 3 ? C.accent : C.muted} />
            {h.text}
          </div>
        ))}
      </div>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {PANES.map((pane) => {
          const p = prog(t, q[pane.cue] - 0.4, 0.8);
          if (p < 0.002) return null;
          const x1 = SRC.x + SRC.w;
          const y1 = SRC.y + SRC.h / 2;
          const x2 = PANE.x;
          const y2 = pane.y + PANE.h / 2;
          const len = 340;
          return (
            <g key={pane.name}>
              <path
                d={`M ${x1} ${y1} C ${x1 + 120} ${y1}, ${x2 - 120} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={C.accent}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray={`${len * p} ${len}`}
                opacity={0.8}
              />
              <circle cx={x1} cy={y1} r={6} fill={C.surface} stroke={C.accent} strokeWidth={2.5} />
            </g>
          );
        })}
      </svg>
      {PANES.map((pane) => {
        const p = prog(t, q[pane.cue] - 0.6, 0.7);
        const ans = prog(t, q[pane.cue] + 0.4, 0.7);
        return (
          <div
            key={pane.name}
            style={{
              position: "absolute",
              left: PANE.x,
              top: pane.y,
              width: PANE.w,
              height: PANE.h,
              ...card,
              padding: "26px 34px",
              opacity: p,
              transform: `translateX(${(1 - p) * 24}px)`,
            }}
          >
            <div style={{ ...label, fontSize: 19 }}>In {pane.name}</div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
              <div style={{ background: C.subtle, border: `1.5px solid ${C.border}`, borderRadius: "18px 18px 4px 18px", padding: "12px 22px", fontSize: 26, color: C.fg }}>
                {pane.question}
              </div>
            </div>
            <div style={{ marginTop: 20, opacity: ans, transform: `translateY(${(1 - ans) * 12}px)` }}>
              <pane.Answer chips={chips} />
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const SourceNumber: React.FC<{ n: number; on: number }> = ({ n, on }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth: 32,
      height: 32,
      borderRadius: 8,
      background: C.accentSubtle,
      border: `1.5px solid ${C.accentBorder}`,
      color: C.accent,
      fontSize: 18,
      fontWeight: 600,
      marginLeft: 12,
      boxSizing: "border-box",
      opacity: on,
      transform: `scale(${lerp(0.6, 1, on)})`,
    }}
  >
    {n}
  </span>
);

const Inner: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ border: `1.5px solid ${C.border}`, borderRadius: 12, padding: "18px 22px", background: C.surface }}>{children}</div>
);

function FlowAnswer({ chips }: { chips: number }) {
  return (
    <Inner>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Icon name="gitBranch" size={24} color={C.muted} />
        <div style={{ fontSize: 28, fontWeight: 600, color: C.fg }}>Waiting for approval</div>
        <SourceNumber n={1} on={chips} />
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        <Pill tone="warning" size={19}>
          Bottleneck
        </Pill>
        <Pill tone="neutral" size={19}>
          Accounts differ: a day to a week
        </Pill>
      </div>
    </Inner>
  );
}

function RecAnswer({ chips }: { chips: number }) {
  return (
    <Inner>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Icon name="lightbulb" size={24} color={C.muted} />
        <div style={{ fontSize: 28, fontWeight: 600, color: C.fg }}>One route for supplier invoices</div>
        <SourceNumber n={2} on={chips} />
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "center" }}>
        <Pill tone="success" size={19}>
          People
        </Pill>
        <Pill tone="info" size={19}>
          Systems
        </Pill>
        <Pill tone="info" size={19}>
          AI
        </Pill>
        <div style={{ fontSize: 20, color: C.muted, marginLeft: 6 }}>
          Value <span style={{ color: C.success }}>High</span> · Effort <span style={{ color: C.success }}>Low</span>
        </div>
      </div>
    </Inner>
  );
}
