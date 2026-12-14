# Fabric onboarding tour and marketing film

The app serves both videos directly from [public/demo](../../public/demo/).
Each cut has its own MP4, English WebVTT captions and JPEG poster.
A normal app build uses the committed files and needs no video tooling.

| Remotion composition | App player | Length | Content |
| --- | --- | --- | --- |
| `Film` | [Marketing and contact dialog](../../src/features/marketing/marketing-landing-demos.tsx) · `fabric-film` | 1:45 | A stalled project handover, an interview, evidence, recommendations, AskFabric, Claude and Copilot Studio, then the demo invitation. |
| `Tour` | [Onboarding](../../src/features/onboarding/tour-player.tsx) · `fabric-tour` | 1:43 | Find a process, start an AI interview and follow the contribution into the process map and recommendations. |

The tour transcript uses the same WebVTT file as the player. The completion
rules live in onboarding. Keep the file names and caption timings in sync.

## Reproduce the current release

Run commands in `tools/demo-video`. The reference build used Node 26.13.0,
npm 12.2.3, Python 3.11.9 and FFmpeg 7.1.1 on Windows. Put `python`, `ffmpeg`
and `ffprobe` on PATH. The first render needs network access for Remotion's
browser and Google Fonts. Use the lockfile and [Python pins](requirements.txt).

1. Get the private `fabric-inputs.tar.xz` from the teammate who produced this
   release. Put it in `tools/demo-video/out/`, creating the directory if needed.
   The matching SHA-256 is in [inputs.sha256](inputs.sha256). Keep a private
   backup before clearing `out/`.
2. From the repository root, install the dependencies and run the build.

```sh
cd tools/demo-video
npm ci
python -m venv .venv
# PowerShell
.\.venv\Scripts\Activate.ps1
# macOS or Linux, use "source .venv/bin/activate" instead
python -m pip install -r requirements.txt
npm run build
npm run check
```

On a fresh checkout, the build verifies and restores the bundle, refreshes the
voice index, copies the app icon, renders both compositions, mixes the audio,
and writes the six files to `../../public/demo/`. No login, live question or
ElevenLabs request is involved. With existing assets, the build uses your local
edits. Run `npm run inputs:restore` to check them against the bundle. It restores
missing files and stops if a file differs. Use a clean checkout for an exact
rebuild. Encoding and font rasterisation can vary across machines.

**Verify an existing release** with `npm run check` and Node plus FFmpeg alone.
It checks the shipped video and poster dimensions, English subtitles, audio
format, duration, loudness and true peak. It also runs the onboarding transcript
parser on both caption files and compares every word with [clips.json](clips.json).

To compare a fresh render with the committed release, run `npm run review` and
then `npm run check -- --compare` before running `npm run finish`. This also
checks frame counts, video similarity and captions, and reports whether the
encoded audio matches byte for byte.

## Review and promote changes

| Command | Result |
| --- | --- |
| `npm run studio` | Open **Cuts** and **Explainers** in Remotion Studio. The five-stage loop remains a standalone explainer. |
| `npm run review` | Rebuild both cuts and [the local player](out/review/index.html). Leave the app files alone. |
| `npm run finish` | Verify all six files against the last review's hashes and copy that pair to the app. |
| `npm run build` | Run review and finish together. |
| `npm run render` | Prepare assets and render both 1080p, 30 fps masters under `out/fabric-{tour,film}-master.mp4`. |
| `npm run render:tour` or `npm run render:film` | Re-render one master after `npm run assets`. Rebuild both for shared edits. |
| `npm run cut-info -- --review` | Write cue times, screen lists, captions and poster times to `out/review/`. |
| `npm run review:mix` | Reuse both current masters after a score, caption or player edit. Visual, timing, narration or UI sound changes need a fresh render. |

Open `out/review/index.html` in Chrome. Check both videos with captions on.
Watch the Insights focus, Copy button, AskFabric composer, first citation,
Sources list and close. **December original** appears only if `out/previous/`
contains both original masters from `4e66542` with their matching
`cut-{tour,film}.en.vtt` and `cut-{tour,film}-poster-at.txt` files.

[review.mjs](review.mjs) creates the web MP4s with H.264 CRF 20, faststart,
48 kHz stereo AAC at 224 kbps and selectable English subtitles. The external
VTT files carry the web cue positions. [finish.mjs](finish.mjs) maps
`fabric-{cut}.jpg` to `fabric-{cut}-poster.jpg` and preserves the MP4 and
caption names. Commit all changed app assets with the matching source changes.
Before an external release, confirm the team’s Remotion licence and review the
visible capture content.

## Editing the cuts

- [plan.tsx](src/cut/plan.tsx) ties camera moves, highlights and transitions to
  spoken phrases. [timeline.ts](src/cut/timeline.ts) controls pacing and cue
  breaks. Update both when editing the script. [Cut.tsx](src/cut/Cut.tsx)
  controls the cursor, voice gains, click and typing sounds, and tour chapters.
- [Brand.tsx](src/explainers/Brand.tsx) and [Bookends.tsx](src/cut/Bookends.tsx)
  provide the film's typography, moving lines and closing invitation. The tour
  uses [title cards](src/cut/cards.tsx) and the same Fabric icon.
- [score.py](score.py) synthesises the original 40-bar, 92 BPM film score and
  the tour's short cues with a fixed seed. The tour has no continuous music.
  Both tracks duck during narration. Recheck the timed notes and transitions
  after changing scene lengths. The mix uses two-pass loudness normalisation
  targeting −16 LUFS with headroom for AAC.
- Keep the handover example consistent across Problem, Interview, Voices and
  Assistants. Check the People, Systems and AI text against the captured
  recommendation after each recapture.

## Refresh private inputs

The archive contains only the masked screenshots used in the plans, two
capture manifests, narration MP3s with character alignments and five sound
effects. The browser profile, private substitutions, saved thread address,
unused frames and old November recordings stay outside it.

After replacing inputs, inspect the masked frames, run `npm run review` and
check the cuts. Back up the previous archive, then run `npm run inputs:pack`
to replace the local bundle and update `inputs.sha256`. Keep the new bundle
with the team's private release materials and commit its checksum.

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

The build refuses to mix a cut with pending narration. The voice index reuses
the first sentence of the longer December welcome and trims the captions to match. Missing or changed recordings get estimated timing
and a silent **Voice pending** overlay. Check for these before sharing a preview.

To record, set `ELEVENLABS_API_KEY` in the shell environment. Run `npm run voice`
to voice pending clips, or `npm run voice -- f-close` to replace a specific clip.
Both commands send text to ElevenLabs and rebuild the index. [tts.mjs](tts.mjs)
uses `eleven_v4` with voice `Fusz6E05Jf8e5xqSb8Sd`. Bracketed delivery directions
stay out of the captions.

Run `npm run sfx` to download the CC0 click and whoosh and synthesise three key taps.
