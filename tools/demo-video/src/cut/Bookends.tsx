import { AbsoluteFill } from "remotion";
import { Logo, Threads, ink, moss, sans, serif } from "../explainers/Brand";
import { prog, fontFamily } from "../explainers/theme";

export function Close({ t, first, second, cta }: { t: number; first: number; second: number; cta: number }) {
  const show = (at: number) => ({ opacity: prog(t, at, 0.6), transform: "translateY(" + (1 - prog(t, at, 0.6)) * 20 + "px)" });
  return (
    <AbsoluteFill style={{ fontFamily, color: ink, justifyContent: "center", alignItems: "center", paddingBottom: 46 }}>
      <Threads t={t + 4} />
      <div style={show(0.12)}>
        <Logo size={126} />
      </div>
      <div style={{ fontSize: 76, fontWeight: 600, letterSpacing: "-.052em", fontFamily: sans, marginTop: 58, ...show(first) }}>
        Capture how work really happens,
      </div>
      <div
        style={{ fontFamily: serif, fontSize: 88, fontWeight: 400, fontStyle: "italic", letterSpacing: "-.045em", color: moss, marginTop: 6, ...show(second) }}
      >
        and find the changes worth making.
      </div>
      <div
        style={{
          background: ink,
          color: "white",
          borderRadius: 70,
          display: "flex",
          alignItems: "center",
          gap: 28,
          padding: "20px 42px",
          fontSize: 38,
          letterSpacing: "-.025em",
          fontWeight: 500,
          marginTop: 68,
          ...show(cta),
        }}
      >
        Book a demo <span style={{ fontWeight: 400, color: "#d2e0c6" }}>bizfabric.ai ↗</span>
      </div>
    </AbsoluteFill>
  );
}
