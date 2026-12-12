// Studio previews of each explainer on its placeholder timing, so they can be built and
// reviewed before any voiceover or capture exists. Not rendered into either cut.
import React from "react";
import { AbsoluteFill, Composition, Folder, Img, staticFile, useCurrentFrame } from "remotion";
import { Assistants, ASSISTANTS_SECONDS } from "./Assistants";
import { Interview } from "./Interview";
import { Lanes, LANES_SECONDS } from "./Lanes";
import { Loop, LOOP_SECONDS } from "./Loop";
import { Problem, PROBLEM_SECONDS } from "./Problem";
import { Voices, VOICES_SECONDS } from "./Voices";

const FPS = 30;

const scenes: { id: string; seconds: number; C: React.FC<{ t: number }> }[] = [
  { id: "Problem", seconds: PROBLEM_SECONDS, C: Problem },
  { id: "Interview", seconds: 6, C: Interview },
  { id: "Loop", seconds: LOOP_SECONDS, C: Loop },
  { id: "Voices", seconds: VOICES_SECONDS, C: Voices },
  { id: "Lanes", seconds: LANES_SECONDS, C: Lanes },
  { id: "Assistants", seconds: ASSISTANTS_SECONDS, C: Assistants },
];

const at = (C: React.FC<{ t: number }>): React.FC => () => {
  const frame = useCurrentFrame();
  return <C t={frame / FPS} />;
};

// Lanes as S4 uses it: over the recommendation capture, which the tour blurs behind a focus.
const LanesOverlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: "#F7F5F0" }}>
      <Img src={staticFile("cap/recs-plan.jpg")} style={{ width: 1920, height: 1080, filter: "blur(3.5px)" }} />
      <Lanes t={t} overlay />
    </AbsoluteFill>
  );
};

export const ExplainerPreviews: React.FC = () => (
  <Folder name="Explainers">
    <Composition id="Explainer-Lanes-Overlay" component={LanesOverlay} durationInFrames={Math.ceil(LANES_SECONDS * FPS)} fps={FPS} width={1920} height={1080} />
    {scenes.map((s) => (
      <Composition key={s.id} id={`Explainer-${s.id}`} component={at(s.C)} durationInFrames={Math.ceil(s.seconds * FPS)} fps={FPS} width={1920} height={1080} />
    ))}
  </Folder>
);
