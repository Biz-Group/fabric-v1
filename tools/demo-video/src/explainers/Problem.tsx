import { AbsoluteFill } from "remotion";
import { card, fontFamily, prog, withDefaults, Cues } from "./theme";
import { Threads, Logo, ink, moss, sans, serif } from "./Brand";
type K = "doc" | "heads" | "stale" | "exceptions";
export const PROBLEM_SECONDS = 11;
const defaults: Cues<K> = { doc: 0.4, heads: 3.55, stale: 6.1, exceptions: 8 };
export function Problem({ t, cues }: { t: number; cues?: Partial<Cues<K>> }) {
  const q = withDefaults(defaults, cues);
  const stale = prog(t, q.stale, 0.6);
  return (
    <AbsoluteFill style={{ fontFamily, color: ink }}>
      <Threads t={t} />
      <div style={{ position: "absolute", left: 144, top: 104 }}>
        <Logo size={58} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 138,
          top: 316,
          fontFamily: sans,
          fontSize: 126,
          letterSpacing: "-.061em",
          lineHeight: 1.02,
          fontWeight: 600,
          opacity: prog(t, -0.3, 0.78),
          transform: "translateY(" + (1 - prog(t, 0, 0.65)) * 22 + "px)",
        }}
      >
        Why do project
        <br />
        handovers
        <br />
        <em style={{ fontFamily: serif, fontWeight: 400, color: moss, fontSize: 154, lineHeight: 1.15 }}>stall?</em>
      </div>
      <div
        style={{
          position: "absolute",
          left: 1082,
          top: 220,
          width: 608,
          height: 540,
          ...card,
          padding: 50,
          borderRadius: 24,
          opacity: prog(t, q.doc, 0.56),
          transform: "translateY(" + (1 - prog(t, q.doc, 0.56)) * 34 + "px) rotate(" + (1 - stale * 3) + "deg)",
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 3, fontWeight: 600, color: moss }}>PROCEDURE</div>
        <div style={{ fontFamily: sans, fontSize: 52, letterSpacing: "-.04em", fontWeight: 600, marginTop: 5 }}>Project handover</div>
        <div style={{ fontSize: 24, color: "#636863", marginTop: 6 }}>Last reviewed in 2022</div>
        {["Sales sends the files", "The PM checks the pack", "Planning begins"].map((s, i) => (
          <div
            key={s}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              fontSize: 32,
              marginTop: i ? 22 : 40,
              opacity: prog(t, q.doc + 0.25 + i * 0.36, 0.47) * (1 - 0.28 * stale),
            }}
          >
            <div
              style={{
                borderRadius: 99,
                background: "#e5e9df",
                color: moss,
                fontWeight: 600,
                width: 49,
                height: 49,
                textAlign: "center",
                lineHeight: "49px",
                fontSize: 25,
              }}
            >
              {i + 1}
            </div>
            {s}
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            bottom: 25,
            right: 35,
            background: "#fff1d8",
            color: "#924411",
            padding: "9px 20px",
            borderRadius: 12,
            opacity: stale,
            fontSize: 25,
            fontWeight: 600,
            transform: "rotate(-6deg)",
          }}
        >
          Out of date
        </div>
      </div>
      {["I start the same day.", "I wait days for files.", "Who has the contract?"].map((s, i) => {
        const p = prog(t, [q.heads, q.heads + 0.92, q.exceptions][i], 0.48);
        return (
          <div
            key={s}
            style={{
              position: "absolute",
              left: [1275, 930, 1255][i],
              top: [135, 688, 799][i],
              ...card,
              fontWeight: 500,
              letterSpacing: "-.02em",
              fontSize: 36,
              padding: "19px 31px",
              background: i === 1 ? "#283c32" : "#fff",
              color: i === 1 ? "white" : ink,
              borderColor: i === 1 ? "#283c32" : "#dbddd6",
              borderRadius: i === 1 ? "27px 27px 27px 4px" : "27px 27px 4px 27px",
              opacity: p,
              transform: "translateY(" + (1 - p) * 22 + "px)",
            }}
          >
            “{s}”
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
