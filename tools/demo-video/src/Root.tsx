import React from "react";
import { Composition, Folder } from "remotion";
import { Cut, cutFrames } from "./cut/Cut";
import { ExplainerPreviews } from "./explainers/previews";
import { FPS } from "./cut/timeline";

export const Root: React.FC = () => (
  <>
    <Folder name="Cuts">
      {/* Lengths are worked out when each cut is opened, so a bad cue breaks only that cut. */}
      {(["tour", "film"] as const).map((cut) => (
        <Composition
          key={cut}
          id={cut === "tour" ? "Tour" : "Film"}
          component={Cut}
          defaultProps={{ cut }}
          calculateMetadata={() => ({ durationInFrames: cutFrames(cut) })}
          durationInFrames={1}
          fps={FPS}
          width={1920}
          height={1080}
        />
      ))}
    </Folder>
    <ExplainerPreviews />
  </>
);
