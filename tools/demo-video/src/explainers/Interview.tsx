import { AbsoluteFill } from "remotion";
import { C, backdrop, card, fontFamily, label, prog } from "./theme";
import { Threads } from "./Brand";
import { Avatar, Icon } from "./ui";

export function Interview({ t }: { t: number }) {
  const question = prog(t, 0, 0.5);
  const reply = prog(t, 1.95, 0.5);
  return (
    <AbsoluteFill style={{ fontFamily, background: backdrop, alignItems: "center", justifyContent: "center", paddingBottom: 60 }}>
      <Threads t={t} dark />
      <div style={{ ...label, position: "relative", color: "#dae8d6", fontSize: 26 }}>Example interview · Project handover</div>
      <div style={{ position: "relative", display: "flex", height: 158, alignItems: "center", gap: 8 }}>
        {Array.from({ length: 57 }, (_, i) => {
          const power = Math.pow(Math.sin((Math.PI * i) / 56), 1.3);
          const pulse = 0.15 + 0.85 * Math.abs(Math.sin(i * 0.35 - t * 5) * Math.cos(i * 0.13 + t * 3));
          return <div key={i} style={{ width: 6, borderRadius: 6, height: 7 + 104 * power * pulse, background: "#c9e7bb", opacity: 0.48 + 0.52 * power }} />;
        })}
      </div>
      <div
        style={{
          position: "relative",
          width: 1310,
          display: "flex",
          flexDirection: "column",
          gap: 32,
          fontSize: 44,
          fontWeight: 500,
          letterSpacing: "-0.02em",
          lineHeight: 1.32,
          color: C.fg,
        }}
      >
        <div
          style={{
            ...card,
            alignSelf: "flex-start",
            display: "flex",
            alignItems: "center",
            gap: 28,
            padding: "36px 46px",
            opacity: question,
            transform: "translateY(" + (1 - question) * 28 + "px)",
          }}
        >
          <Icon name="mic" size={52} color={C.accent} /> What holds up a handover?
        </div>
        <div
          style={{
            ...card,
            alignSelf: "flex-end",
            display: "flex",
            alignItems: "center",
            gap: 28,
            padding: "36px 46px",
            background: "#dce9d3",
            color: "#172c25",
            opacity: reply,
            transform: "translateY(" + (1 - reply) * 28 + "px)",
          }}
        >
          <Avatar initials="NL" size={78} style={{ background: "#344d3f", color: "#fff", border: "none" }} />{" "}
          <span>
            I wait days for missing files.
            <br />I chase the signed contract.
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
}
