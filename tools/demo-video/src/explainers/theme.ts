// Shared look for the explainer scenes. They are drawn, not captured, but should read as the
// product itself: the app's own tokens (src/app/globals.css, converted from OKLCH), Inter, its
// lucide icons, white bordered surfaces, and the workspace accent every capture shows (Biz
// Group's navy). They stay calm: no blur trails, light leaks or shine.
import { Easing } from "remotion";
import { loadFont } from "@remotion/google-fonts/Inter";

export const { fontFamily } = loadFont("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });

export const C = {
  // App neutrals (light theme).
  fg: "#0a0a0a",
  primary: "#171717",
  muted: "#515d62",
  faint: "#a1a1a1",
  border: "#e5e5e5",
  surface: "#ffffff",
  subtle: "#f5f5f5",
  // The workspace accent: Biz Group's navy, as on Shortlist, the selected tab and the tree.
  accent: "#014574",
  accentSubtle: "#e6eef4",
  accentBorder: "#b7cbdb",
  // App status tones: text/icon, tint, border.
  success: "#007a55",
  successSubtle: "#ecfdf5",
  successBorder: "#a4f4cf",
  warning: "#ab4600",
  warningSubtle: "#fffbeb",
  warningBorder: "#fee685",
  info: "#0069a8",
  infoSubtle: "#f0f9ff",
  infoBorder: "#b8e6fe",
  // Process-flow node colours (BRANDING_KIT.md), for the little map motif.
  action: "#3B82F6",
  decision: "#E8A63A",
  handoff: "#7C67D9",
  risk: "#D65B4A",
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const glide = Easing.bezier(0.45, 0, 0.15, 1);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** 0→1 over `len` seconds starting at `at`, eased. */
export const prog = (t: number, at: number, len = 0.6) => ease(clamp01((t - at) / len));

/** Surfaces sit one clear step above the canvas: white, the app's border, and a soft two-layer shadow. */
export const SHADOW = "0 1px 2px rgba(10,10,10,0.06), 0 12px 32px -8px rgba(10,10,10,0.18)";
export const card: React.CSSProperties = {
  background: C.surface,
  border: `1.5px solid ${C.border}`,
  borderRadius: 14,
  boxShadow: SHADOW,
  boxSizing: "border-box",
};

/** A neutral canvas a few steps darker than the white surfaces, so components separate from it. */
export const backdrop = `radial-gradient(1500px 1000px at 50% 42%, #fbfbfa 0%, #e8eef0 70%, #dbe4e7 100%)`;

/** The app's small uppercase section label ("THE PROBLEM", "AGREEMENTS"). */
export const label: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 600,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: C.muted,
};

/**
 * Every explainer takes its local time `t` (seconds from the scene's start) and a set of named
 * cues. Each cue defaults to a placeholder time; once the voiceover exists, Demo passes the
 * moment the matching word is spoken (via `w(scene, phrase)`), exactly as the UI scenes do.
 */
export type Cues<K extends string> = Record<K, number>;
export const withDefaults = <K extends string>(defaults: Cues<K>, cues?: Partial<Cues<K>>): Cues<K> => ({ ...defaults, ...cues });
