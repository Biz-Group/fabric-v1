import type { StaticImageData } from "next/image";

// Feature crops for the release notes, in light and dark. They are captured from the Biz Group
// workspace with people's names and contributor quotes swapped for stand-ins, by
// tools/demo-video/capture-notes.mjs and notes-webp.mjs. An item in release-notes-data.ts names
// its picture with `image`.
import accentDark from "./images/accent-dark.webp";
import accentLight from "./images/accent-light.webp";
import askAboutDark from "./images/ask-about-dark.webp";
import askAboutLight from "./images/ask-about-light.webp";
import askChartDark from "./images/ask-chart-dark.webp";
import askChartLight from "./images/ask-chart-light.webp";
import askSourceDark from "./images/ask-source-dark.webp";
import askSourceLight from "./images/ask-source-light.webp";
import askfabricDark from "./images/askfabric-dark.webp";
import askfabricLight from "./images/askfabric-light.webp";
import captureActionsDark from "./images/capture-actions-dark.webp";
import captureActionsLight from "./images/capture-actions-light.webp";
import firstStepsDark from "./images/first-steps-dark.webp";
import firstStepsLight from "./images/first-steps-light.webp";
import flowLanesDark from "./images/flow-lanes-dark.webp";
import flowLanesLight from "./images/flow-lanes-light.webp";
import flowMapDark from "./images/flow-map-dark.webp";
import flowMapLight from "./images/flow-map-light.webp";
import homeDark from "./images/home-dark.webp";
import homeLight from "./images/home-light.webp";
import onBehalfDark from "./images/on-behalf-dark.webp";
import onBehalfLight from "./images/on-behalf-light.webp";
import overviewDark from "./images/overview-dark.webp";
import overviewLight from "./images/overview-light.webp";
import recPartsDark from "./images/rec-parts-dark.webp";
import recPartsLight from "./images/rec-parts-light.webp";
import recQuotesDark from "./images/rec-quotes-dark.webp";
import recQuotesLight from "./images/rec-quotes-light.webp";
import recsDark from "./images/recs-dark.webp";
import recsLight from "./images/recs-light.webp";
import searchDark from "./images/search-dark.webp";
import searchLight from "./images/search-light.webp";
import themeMenuDark from "./images/theme-menu-dark.webp";
import themeMenuLight from "./images/theme-menu-light.webp";

export type ReleaseNoteImage = {
  light: StaticImageData;
  dark: StaticImageData;
  /** What the picture shows, for screen readers. */
  alt: string;
};

export const releaseNoteImages = {
  "rec-quotes": {
    light: recQuotesLight,
    dark: recQuotesDark,
    alt: "A recommendation's What contributors said section: two short quotes, each with an Open the contribution link.",
  },
  "rec-parts": {
    light: recPartsLight,
    dark: recPartsDark,
    alt: "A recommendation's What to change section, with separate People, Systems and AI parts.",
  },
  askfabric: {
    light: askfabricLight,
    dark: askfabricDark,
    alt: "An AskFabric answer to a question about project handovers, with numbered sources after each point.",
  },
  "ask-source": {
    light: askSourceLight,
    dark: askSourceDark,
    alt: "A numbered source in an AskFabric answer, open to show the finding it came from and an Open source link.",
  },
  "ask-chart": {
    light: askChartLight,
    dark: askChartDark,
    alt: "A bar chart in an AskFabric answer of friction, bottlenecks and handoffs by process, with a Show as table button.",
  },
  "ask-about": {
    light: askAboutLight,
    dark: askAboutDark,
    alt: "AskFabric opened from a process page: Ask about PM Flow, with three suggested questions.",
  },
  recs: {
    light: recsLight,
    dark: recsDark,
    alt: "The Recommendations tab's list, each recommendation tagged People or Systems with its value and effort.",
  },
  home: {
    light: homeLight,
    dark: homeDark,
    alt: "Workspace Home: a welcome, your department's processes with Capture buttons, and Pick up where you left off.",
  },
  "first-steps": {
    light: firstStepsLight,
    dark: firstStepsDark,
    alt: "The first step of the Show me around walkthrough, pointing at the Process Tree.",
  },
  "capture-actions": {
    light: captureActionsLight,
    dark: captureActionsDark,
    alt: "A process header with Start AI interview, opened to show Record a voice note and Upload files.",
  },
  overview: {
    light: overviewLight,
    dark: overviewDark,
    alt: "A process overview with its key facts: process trigger, completion, owning role and core systems.",
  },
  "flow-lanes": {
    light: flowLanesLight,
    dark: flowLanesDark,
    alt: "A process flow in owner lanes named Project manager, Shared and Client, with a step handed down into the Shared lane.",
  },
  "theme-menu": {
    light: themeMenuLight,
    dark: themeMenuDark,
    alt: "The Appearance menu with Light, Dark and System.",
  },
  "on-behalf": {
    light: onBehalfLight,
    dark: onBehalfDark,
    alt: "Starting an AI interview for someone else: the person being recorded, who submitted it, and a consent confirmation.",
  },
  search: {
    light: searchLight,
    dark: searchDark,
    alt: "Ctrl+K search for Learning, with matching functions and departments and an Ask Fabric option.",
  },
  accent: {
    light: accentLight,
    dark: accentDark,
    alt: "The Branding page in Admin: the workspace logo and the accent colours made from it for light and dark.",
  },
  "flow-map": {
    light: flowMapLight,
    dark: flowMapDark,
    alt: "Part of a process flow: a decision step with a Gaps found branch to the next step.",
  },
} satisfies Record<string, ReleaseNoteImage>;

export type ReleaseNoteImageName = keyof typeof releaseNoteImages;
