// Full-frame title and end cards for the cuts. Same look as the explainers: app tokens, white surfaces on a neutral canvas.
import { mark } from "../explainers/Brand";
import React from "react";
import { AbsoluteFill, Img } from "remotion";
import { C, backdrop, card, clamp01, ease, fontFamily, label, prog } from "../explainers/theme";

// Slow concentric rings behind the title cards: a quiet nod to the loop.
const Rings: React.FC<{ t: number }> = ({ t }) => (
  <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
    {Array.from({ length: 9 }, (_, i) => (
      <circle
        key={i}
        cx={960}
        cy={540}
        r={180 + i * 95 + ((t * 18) % 95)}
        fill="none"
        stroke={(i - Math.floor((t * 18) / 95)) % 3 === 0 ? "rgba(1,69,116,0.16)" : "rgba(10,10,10,0.07)"}
        opacity={Math.min(1, (i * 95 + ((t * 18) % 95)) / 95)}
        strokeWidth={2}
      />
    ))}
  </svg>
);

export type TitleWord = { text: string; at: number; color?: string };

// A word that sharpens and rises into place.
const Word: React.FC<{ t: number; at: number; color?: string; children: React.ReactNode }> = ({ t, at, color, children }) => {
  const p = ease(clamp01((t - at) / 0.45));
  return (
    <span style={{ display: "inline-block", color, opacity: p, filter: `blur(${(1 - p) * 8}px)`, transform: `translateY(${(1 - p) * 14}px)` }}>{children}</span>
  );
};

export const TitleCard: React.FC<{
  t: number;
  t0: number;
  kicker?: string;
  words: TitleWord[];
  footer?: { text: string; at: number };
}> = ({ t, t0, kicker, words, footer }) => {
  const p = (d: number, len = 0.6) => prog(t, t0 + d, len);
  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop, alignItems: "center", justifyContent: "center" }}>
      <Rings t={t} />
      <div style={{ textAlign: "center", transform: `translateY(${(1 - p(0)) * 24}px)` }}>
        {kicker && <div style={{ ...label, fontSize: 26, letterSpacing: "0.18em", opacity: p(0.15), marginBottom: 18 }}>{kicker}</div>}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 34,
            fontSize: 156,
            fontWeight: 600,
            letterSpacing: "-0.045em",
            color: C.fg,
            lineHeight: 1,
            opacity: p(0),
          }}
        >
          <Img src={mark} style={{ width: 136, height: 136, borderRadius: 30 }} />
          Fabric.
        </div>
        <div style={{ marginTop: 44, fontSize: 48, fontWeight: 500, color: C.fg, display: "flex", gap: 14, justifyContent: "center", alignItems: "center" }}>
          {words.map((wd, i) => (
            <Word key={i} t={t} at={wd.at} color={wd.color}>
              {wd.text}
            </Word>
          ))}
        </div>
        {footer && (
          <div style={{ marginTop: 56, display: "flex", justifyContent: "center", opacity: prog(t, footer.at, 0.5) }}>
            <div style={{ ...card, borderRadius: 999, padding: "14px 30px", fontSize: 30, fontWeight: 600, color: C.accent }}>{footer.text}</div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
