import { AbsoluteFill, Img, staticFile } from "remotion";
import { loadFont as instrument } from "@remotion/google-fonts/InstrumentSans";
import { loadFont as news } from "@remotion/google-fonts/Newsreader";

export const mark = staticFile("fabric-icon-512.png");
export const sans = instrument("normal", { weights: ["600"], subsets: ["latin"] }).fontFamily;
export const serif = news("italic", { weights: ["400"], subsets: ["latin"] }).fontFamily;
export const ink = "#11161c",
  moss = "#47593d";

export function Logo({ size = 56 }: { size?: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: size * 0.28,
        fontFamily: sans,
        fontWeight: 600,
        fontSize: size,
        letterSpacing: "-0.068em",
        color: ink,
        lineHeight: 1,
      }}
    >
      <Img src={mark} width={size} height={size} style={{ borderRadius: size * 0.23 }} />
      Fabric.
    </div>
  );
}

export function Threads({ t, dark = false }: { t: number; dark?: boolean }) {
  return (
    <AbsoluteFill
      style={{
        background: dark
          ? "radial-gradient(100% 130% at 20% 30%, #273d37, #111e20 65%, #10191c)"
          : "radial-gradient(100% 120% at 43% 45%, #fffefb, #f5f3ed 62%, #e2e8de)",
      }}
    >
      <svg width="1920" height="1080" fill="none">
        {Array.from({ length: 17 }, (_, i) => {
          const h = 18 * Math.sin(t * 0.55 + i * 0.12);
          const d = `M -80 ${735 + i * 24} C 435 ${750 - i * 10 + h}, 450 ${1230 + i * 18}, 1090 ${760 + i * 25 + h} S 1570 ${25 + i * 19}, 2020 ${175 + i * 9 - h}`;
          return (
            <g key={i}>
              <path d={d} stroke={dark ? "#cfeacc" : "#637a59"} strokeWidth={1.8} opacity={dark ? 0.16 : 0.18} />
              {i % 6 === 1 && (
                <path
                  d={d}
                  pathLength={1}
                  stroke={dark ? "#c8e8a9" : "#6c815b"}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray=".032 .968"
                  strokeDashoffset={-t * 0.088 - i * 0.1}
                  opacity={0.66}
                />
              )}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
}
