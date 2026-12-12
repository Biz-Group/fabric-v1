# Fabric onboarding tour and marketing film

| Remotion composition | December preview | What viewers see |
| --- | --- | --- |
| `Tour` | 1:44 | The workspace at 0:03, then how to find a process, start an AI interview and review the contribution. |
| `Film` | 1:46 | “Why do project handovers stall?” An illustrative interview about missing documents leads into the product demo, Claude and Copilot Studio, and a demo invitation. |

Both cuts show how Fabric compares accounts, maps a process and recommends changes.
The AskFabric scene shows the answer, highlights its first citation and zooms in on
the Sources list. The five-stage loop remains available in Studio as a standalone explainer.

**These are local previews.** The [onboarding player](../../src/features/onboarding/tour-player.tsx)
and [marketing dialog](../../src/features/marketing/marketing-landing-demos.tsx)
still play the November tour from the app's `public/demo/`. The onboarding transcript
comes from the same WebVTT file as the captions.

## Watch or rebuild the previews

If the previews already exist, open `tools/demo-video/out/review/index.html` in
Chrome. Choose a video and jump to any scene. **December original** switches to
the corresponding scene in the previous cut when both originals are available.

To rebuild, use Node 24, Chrome, and `ffmpeg` and `ffprobe` on your PATH.
Start at the repository root. All subsequent commands run in `tools/demo-video`.

```sh
cd tools/demo-video
npm ci
npm run review
```

The build needs local assets. On a fresh checkout, see [Local inputs](#local-inputs).
Review refreshes the voice index, renders both cuts at 1080p and 30 fps, normalises
audio to −16 LUFS and generates the player. It uses existing captures and recordings
without signing in, asking a question or calling ElevenLabs.

| Under `out/review/` | Contents |
| --- | --- |
| `index.html` | Local player with scene shortcuts and English captions |
| `fabric-tour.mp4`, `fabric-film.mp4` | Finished previews with selectable English subtitles |
| `fabric-{tour,film}.en.vtt`, `fabric-{tour,film}.jpg` | Web captions and posters |
| `{tour,film}-raw.mp4` | Remotion renders used by `review.mjs` |

After a player-only edit, run `node review.mjs` to reuse the current raw renders.
After a visual, timing or narration change, run `npm run review` again.

## Preserve the comparison

The December originals were rendered from `4e66542`. Git does not store the videos.
The player needs these files in `out/` for both `tour` and `film`.

- `fabric-{cut}-master.mp4`
- `cut-{cut}.en.vtt`
- `cut-{cut}-poster-at.txt`

**Back up those six files before replacing the masters or their captions.**
The player reads the original videos directly from these paths. For routine checks,
use the first three commands below.

| Command | Effect |
| --- | --- |
| `npm run studio` | Scrub the compositions under **Cuts** and **Explainers**. |
| `npm run cut-info -- --review` | Print scene timings and write captions, chapter starts and poster times under `out/review/`. |
| `npm run review` | Rebuild both previews and the player. Preserve the originals. |
| `npm run cut-info` | Replace both caption files and poster times in `out/`. |
| `npm run render:tour` or `npm run render:film` | Replace the corresponding master in `out/`. |

**Avoid `npm run render` and `npm run finish` for these cuts.** They target the
frozen November composition, `FabricDemo`. The former would pair November narration
with December captures. The latter writes into the app's `public/demo/`.

## Local inputs

The tool's `public/`, `profile/` and `out/` directories are gitignored. Restore
the following assets from a trusted local copy or regenerate them as described below.

| Path | Purpose |
| --- | --- |
| `public/cap/` | Main screenshots, scroll and pan sequences, and element positions in `manifest.json` |
| `public/cap-ask/` | AskFabric screenshots, stream, manifest and saved thread address |
| `public/vo2/` | December MP3s, character timings and generated `index.json` |
| `public/sfx/` | Mouse click, transition sound and three key taps |
| `public/vo/` | November timing JSON files, including `durations.json`. Restore these from backup because `src/Root.tsx` still imports the frozen composition. |

The 11 December backup is `fabric-v1-demo-video-public-backup-2026-12-11` beside
the repo on the original workstation. Restore only the missing November timing
files for a current build. Replacing all of `public/` would revert the captures.

### Refresh the product screens

1. Run `npm run login` and sign in to `biz-group.bizfabric.ai` as an admin.
   Chrome closes when sign-in completes. Keep `profile/` and `after-login.png` private.
2. Copy [mask-names.example.json](mask-names.example.json) to `mask-names.json`
   and [quote-standins.example.json](quote-standins.example.json) to
   `quote-standins.json`. Fill in the private substitutions for contributors,
   transcript names, your own name and the recommendation quotes.
3. Run `npm run capture`. This **replaces `public/cap/`** and resets saved site
   zoom in the capture profile. The script records the UI at 2× density, without
   changing decisions, ratings or generated recommendations.
4. Run `npm run capture-ask` only if the AskFabric shots need refreshing.
   **Without `public/cap-ask/thread.txt`, this sends a live question** and uses one
   daily question from the account. The question is “What slows down project
   handovers in PM Flow?” Later runs reopen the thread and refresh the answer
   stills. Keep the whole directory together so the earlier typing and streaming
   frames survive. Use `npm run capture-ask -- --ask-again` to ask afresh.
5. Inspect the stills for unlisted names and sensitive text. The automated checks
   cover listed names and unswapped recommendation quotes. Check the measured
   boxes in both manifests against the 1920×1080 layout, especially the first
   citation in `ask-answer-top` and the Sources list in `ask-answer`.

### Update narration and sound

Edit [clips.json](clips.json) for the narration and cut order. Update matching
phrase cues in [plan.tsx](src/cut/plan.tsx) and [timeline.ts](src/cut/timeline.ts).
A missing phrase stops the cut from building.

```sh
npm run vo-index
npm run cut-info -- --review
```

The voice index reuses the first sentence of the longer December welcome and
trims the captions to match. Missing or changed recordings get estimated timing
and a silent **Voice pending** overlay. Check for these before sharing a preview.

To record, set `ELEVENLABS_API_KEY` in the shell environment. Run `npm run voice`
to voice pending clips, or `npm run voice -- f-close` to replace a specific clip.
Both commands send text to ElevenLabs and rebuild the index. [tts.mjs](tts.mjs)
uses `eleven_v4` with voice `Fusz6E05Jf8e5xqSb8Sd`. Bracketed delivery directions
stay out of the captions.

Run `npm run sfx` to download the CC0 click and whoosh and synthesise three key taps.

## Editing and quality checks

- [Cut.tsx](src/cut/Cut.tsx) draws the app, cursor, highlights and chapter bar.
  [cards.tsx](src/cut/cards.tsx) draws the titles. Use `ring: true` for a small
  target inside a larger highlight so both remain legible.
- [Explainers](src/explainers/) use fictional initials and the app's visual style.
  Keep the handover example consistent across Problem, Interview, Voices and
  Assistants. Check the People, Systems and AI text in `plan.tsx` against the
  captured recommendation after every recapture.
- To render one scene, run
  `npx remotion render src/index.ts Explainer-Interview out/explainers/Interview.mp4`.
- Watch with captions enabled. Check the Copy button, citation, Sources list
  and final transition. The assistant panes should fade directly into the end card.
  Use FFmpeg's `signalstats` filter to investigate sudden one-frame colour jumps.
- Keep the title rings visible after encoding. Earlier motion blur, light leaks
  and shine caused rendering issues or distracting colour changes.
- Before public release, confirm the Remotion licence and review the local
  storyboard in `docs/demo-video-refresh-plan.md` for the original decisions.
