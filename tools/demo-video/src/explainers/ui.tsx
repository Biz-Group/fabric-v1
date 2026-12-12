// Small pieces of the app's own UI, redrawn at video scale: lucide icons (the same ones the app
// uses), status badges, evidence source chips and initials avatars.
import React from "react";
import { C } from "./theme";

// Lucide icon geometry (lucide-react 1.x, 24×24, stroke 2), copied so this tool needs no new
// dependency. Names match the app: tabs use FileText, Mic, GitBranch, BarChart3, Lightbulb;
// AskFabric uses Sparkles; overview badges ShieldCheck; source chips MessageSquareText.
type Node = ["path", { d: string }] | ["circle", { cx: number; cy: number; r: number }] | ["rect", { x: number; y: number; width: number; height: number; rx: number }];
const ICONS: Record<string, Node[]> = {
  mic: [
    ["path", { d: "M12 19v3" }],
    ["path", { d: "M19 10v2a7 7 0 0 1-14 0v-2" }],
    ["rect", { x: 9, y: 2, width: 6, height: 13, rx: 3 }],
  ],
  fileText: [
    ["path", { d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" }],
    ["path", { d: "M14 2v5a1 1 0 0 0 1 1h5" }],
    ["path", { d: "M10 9H8" }],
    ["path", { d: "M16 13H8" }],
    ["path", { d: "M16 17H8" }],
  ],
  gitBranch: [
    ["path", { d: "M15 6a9 9 0 0 0-9 9V3" }],
    ["circle", { cx: 18, cy: 6, r: 3 }],
    ["circle", { cx: 6, cy: 18, r: 3 }],
  ],
  lightbulb: [
    ["path", { d: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" }],
    ["path", { d: "M9 18h6" }],
    ["path", { d: "M10 22h4" }],
  ],
  sparkles: [
    [
      "path",
      {
        d: "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z",
      },
    ],
    ["path", { d: "M20 2v4" }],
    ["path", { d: "M22 4h-4" }],
    ["circle", { cx: 4, cy: 20, r: 2 }],
  ],
  shieldCheck: [
    ["path", { d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" }],
    ["path", { d: "m9 12 2 2 4-4" }],
  ],
  messageSquareText: [
    ["path", { d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z" }],
    ["path", { d: "M7 11h10" }],
    ["path", { d: "M7 15h6" }],
    ["path", { d: "M7 7h8" }],
  ],
  users: [
    ["path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" }],
    ["path", { d: "M16 3.128a4 4 0 0 1 0 7.744" }],
    ["path", { d: "M22 21v-2a4 4 0 0 0-3-3.87" }],
    ["circle", { cx: 9, cy: 7, r: 4 }],
  ],
  server: [
    ["rect", { x: 2, y: 2, width: 20, height: 8, rx: 2 }],
    ["rect", { x: 2, y: 14, width: 20, height: 8, rx: 2 }],
    ["path", { d: "M6 6h.01" }],
    ["path", { d: "M6 18h.01" }],
  ],
};
export type IconName = keyof typeof ICONS;

export const Icon: React.FC<{ name: IconName; size?: number; color?: string; stroke?: number; style?: React.CSSProperties }> = ({
  name,
  size = 24,
  color = "currentColor",
  stroke = 2,
  style,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", ...style }}>
    {ICONS[name].map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
  </svg>
);

export type Tone = "success" | "warning" | "info" | "accent" | "neutral";
const TONES: Record<Tone, { fg: string; bg: string; border: string }> = {
  success: { fg: C.success, bg: C.successSubtle, border: C.successBorder },
  warning: { fg: C.warning, bg: C.warningSubtle, border: C.warningBorder },
  info: { fg: C.info, bg: C.infoSubtle, border: C.infoBorder },
  accent: { fg: C.accent, bg: C.accentSubtle, border: C.accentBorder },
  neutral: { fg: C.fg, bg: C.surface, border: C.border },
};

/** The app's Badge: a rounded pill in a status tone, optionally with a leading icon. */
export const Pill: React.FC<{ tone: Tone; icon?: IconName; size?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({
  tone,
  icon,
  size = 21,
  style,
  children,
}) => {
  const t = TONES[tone];
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontSize: size,
        fontWeight: 500,
        lineHeight: 1,
        color: t.fg,
        background: t.bg,
        border: `1.5px solid ${t.border}`,
        borderRadius: 999,
        padding: `${size * 0.36}px ${size * 0.62}px`,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {icon && <Icon name={icon} size={size * 0.9} color={t.fg} />}
      {children}
    </div>
  );
};

/** The evidence chip under an overview finding: a speech icon and who said it. */
export const SourceChip: React.FC<{ name: string; style?: React.CSSProperties }> = ({ name, style }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 9,
      fontSize: 21,
      fontWeight: 500,
      color: C.fg,
      background: C.accentSubtle,
      border: `1.5px solid ${C.accentBorder}`,
      borderRadius: 999,
      padding: "8px 16px",
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    <Icon name="messageSquareText" size={20} color={C.accent} />
    {name}
  </div>
);

/** The app's initials avatar: accent tint, accent letters. */
export const Avatar: React.FC<{ initials: string; size?: number; style?: React.CSSProperties }> = ({ initials, size = 72, style }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      background: C.accentSubtle,
      border: `1.5px solid ${C.accentBorder}`,
      color: C.accent,
      fontSize: size * 0.36,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flex: "none",
      boxSizing: "border-box",
      ...style,
    }}
  >
    {initials}
  </div>
);

/** The app wordmark: "Fabric." in Inter, period kept. */
export const Wordmark: React.FC<{ size?: number; style?: React.CSSProperties }> = ({ size = 72, style }) => (
  <div style={{ fontSize: size, fontWeight: 600, letterSpacing: "-0.04em", color: C.fg, lineHeight: 1, ...style }}>Fabric.</div>
);
