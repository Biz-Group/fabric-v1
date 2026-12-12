# Product tour video

Builds the two-minute tour that new members watch in the first-run welcome, and that
anyone can replay from the header's Help menu (`src/features/onboarding/tour-player.tsx`
plays it). The output lives in `public/demo/`. The welcome's transcript is read from the
`.vtt` captions, so keep them in step with the narration.

The video is built from real screens of the `biz-group` tenant. Before any screenshot
is taken, people's names are swapped for stand-ins in the browser. Captures are then
animated in [Remotion](https://remotion.dev) and synced to an ElevenLabs Eleven v4
voiceover.

Requirements: Node 24, Google Chrome, and `ffmpeg`/`ffprobe` on `PATH`.

```sh
cd tools/demo-video
npm install
```

## Reviewing both cuts locally

With the captures, voice and sound effects in place, run `npm run review` from
`tools/demo-video`. Open `out/review/index.html` in Chrome. The page includes chapter
shortcuts, captions and both MP4s. The command refreshes the voice index, renders
both cuts and normalises audio to −16 LUFS. It writes the previews under
`out/review/` and leaves the app and the original masters alone.

The version switch appears when the original December masters, captions and poster
times from commit `4e66542` are still in `out/`. Switching versions restarts the
corresponding scene. Run review before standard render or cut-info commands if you
want this comparison, since those commands reuse the original filenames.

## Regenerating

1. **Sign in.** Run `npm run login`. It opens Chrome on `biz-group.bizfabric.ai`. Sign
   in as an admin, and the window closes by itself. The session is kept in `profile/`,
   which is gitignored.
2. **Names to mask.** Copy `mask-names.example.json` to `mask-names.json`, then list
   every real name that can appear on screen, along with its stand-in. That includes
   contributors, people named in transcripts, and your own name. This file is
   gitignored.
3. **Capture.** Run `npm run capture`. It walks the tenant headlessly at 2× density and
   writes the stills, the scroll/pan frame sequences, and `manifest.json` to
   `public/cap/`. It also takes a hover still before each click and one still per
   keystroke in the command palette. The run aborts if any real name from
   `mask-names.json` is still on screen in any state.
   - The check only knows the listed names. Look over new screens for anyone else,
     such as people named in recommendations.
   - It only views. It never clicks a decision, rating or regenerate control.
   - It clears any page zoom saved in `profile/`. A Ctrl+ during sign-in would
     otherwise rescale every capture.
   - Recommendation quotes are swapped for stand-in text. The pairs live in `quote-standins.json`
     (gitignored, since they hold phrases from real quotes; copy `quote-standins.example.json`).
     A recommendation still showing any other quote is refused, so when the recommendation
     changes, write new stand-ins first.
   - **AskFabric** is captured separately, by `node capture-ask.mjs`, into `public/cap-ask/`.
     Its first run asks one fixed question and keeps the thread, which uses one of the
     account's daily AskFabric questions. Later runs reopen the saved thread
     (`public/cap-ask/thread.txt`) and never ask again. `--ask-again` asks afresh.
4. **Voiceover.** Run:
   ```sh
   ELEVENLABS_API_KEY=$(npx convex env get ELEVENLABS_API_KEY) npm run voice
   ```
   Run that last line from the repo root, or pass the key yourself. It sends the narration
   in `clips.json` to the `eleven_v4` model with voice `Fusz6E05Jf8e5xqSb8Sd` (set in `tts.mjs`).
   It writes one MP3 and its character timings per clip to `public/vo2/`, then rebuilds
   `public/vo2/index.json`.
   - The `[tags]` in the narration are Eleven v4 audio tags. They are performance
     direction, not words, and they are stripped from the captions.
   - Pass clip ids to voice only some clips, for example `npm run voice -- f-close`.
     Without ids it voices every clip still on a placeholder.
5. **Sound effects.** Run `npm run sfx`. It downloads the click and whoosh (CC0, from
   `@remotion/sfx`) into `public/sfx/`. It also synthesises three soft key taps
   (`key1`–`key3.wav`) for keystrokes, since `@remotion/sfx` has no keyboard sound. The new
   cuts use those for typing; mouse clicks keep the click.
6. **Preview.** Run `npm run studio` to scrub the timeline or `npm run review` for local MP4s.
7. **Render.** Run `npm run render:tour` and `npm run render:film`. They write
   `out/fabric-tour-master.mp4` and `out/fabric-film-master.mp4`.
   - Don't run `npm run render` or `npm run finish` yet. They still build and publish the
     November tour (see *The two cuts*), and `finish.mjs` has not been pointed at the new
     masters.

## When the UI changes

The cuts in `src/cut/plan.tsx` use spoken phrases as timing cues. After a script edit,
run `npm run vo-index` and check the cues with `npm run cut-info`.

Cursor targets, highlights, and zooms use element boxes in 1920×1080 CSS pixels. They
all come from `public/cap/manifest.json`, which `capture.mjs` measures from the live DOM.
After a layout change, run the capture again. Then check the boxes by drawing them over
their stills before you render.

## Explainer scenes

Some scenes are drawn rather than captured. They live in `src/explainers/`:

| File | Scene |
|---|---|
| `Problem.tsx` | The problem (marketing film only) |
| `Interview.tsx` | Example interview about missing handover files (marketing film only) |
| `Loop.tsx` | How Fabric works (Studio only) |
| `Voices.tsx` | Many voices, one picture |
| `Lanes.tsx` | People, systems and AI |
| `Assistants.tsx` | Fabric in Claude and Copilot Studio (marketing film only) |

Each one takes its local time `t`. Some also take named cues. The scene plan aligns the explainers with the narration.

- **Preview:** they show in the Studio under *Explainers*. Watchable renders are in `out/explainers/`.
- **Render one:**
  ```sh
  npx remotion render src/index.ts Explainer-Loop out/explainers/Loop.mp4
  ```
- **Content:** the contributors are fictional initials, and the handover interview is illustrative. Explainers never show real names or tenant content.
- **Look:** explainers draw like the app, not the old brand proposal. Colours come from `src/app/globals.css`, along with Inter and lucide icons. Shared pieces live in `theme.ts` and `ui.tsx`:
  - white bordered cards on a slightly darker neutral canvas;
  - the workspace accent seen in the captures (Biz Group navy);
  - the app's badge tones.
- **Logos:** the assistant panes name Claude and Copilot Studio in text only. They carry no logos and don't imitate either product's interface.

The storyboard is in [docs/demo-video-refresh-plan.md](../../docs/demo-video-refresh-plan.md).

## The two cuts (December 2026)

The refresh builds two videos from shared scenes. The November tour (`FabricDemo`,
`Demo.tsx`, `timeline.ts`, `script.json`, `public/vo`) is **frozen**: its finished copy in
`../../public/demo` keeps serving until the new tour replaces it. Don't re-render it from
here. `public/cap` now holds the December captures, so a render would pair November
narration with December screens. To rebuild it, restore `public/` from the backup taken on
11 December 2026 (`fabric-v1-demo-video-public-backup-2026-12-11`, beside the repo folder).

| Composition | What it is | Clip order |
|---|---|---|
| `Tour` | In-app tour, 1:44 voiced | `clips.json` → `cuts.tour` |
| `Film` | Marketing film, 1:46 voiced | `clips.json` → `cuts.film` |

- **Narration:** `clips.json`. Clip ids are new, and voice goes to `public/vo2`.
- **Timing:** `src/cut/timeline.ts` reads `public/vo2/index.json`, which `vo-index.mjs` writes.
  - The tour uses just “Welcome to Fabric!” from the December recording. The index trims the audio timing and captions together.
  - A clip that hasn't been voiced gets a placeholder alignment at the November narrator's speaking rate.
  - The cut then plays silently, with the narration shown on screen as *Voice pending*.
  - Rerun `npm run vo-index` after editing `clips.json`.
- **Choreography:** `src/cut/plan.tsx`, one function per clip.
  - Each sets up its own screen, camera and cursor, so the same scene works in either cut.
  - Visual cues are phrases from `clips.json`. Keep them in step when the narration changes: a missing phrase throws when the cut is built.
- **Rendering:** `src/cut/Cut.tsx` draws either cut. Title cards live in `src/cut/cards.tsx`.
- **Check lengths and write captions:** `npm run cut-info` prints each cut's scene timing. It also writes `out/cut-{tour,film}.en.vtt` and the poster times to `out/`. The names differ from the November tour's, which `finish.mjs` copies into the app.
- **Voice:** `ELEVENLABS_API_KEY=... npm run voice -- [clipId ...]` (step 4 above).
  - With ids, it voices exactly those clips. Without ids, it voices every clip still on a placeholder.
  - Either way it rebuilds the index afterwards.
- **Render:** `npm run render:tour` / `npm run render:film`.
  - `finish.mjs` still finishes only the November tour. Point it at the new masters when they replace it.

**What the cuts show.** Everything comes from the December recapture:
- Recommendations: PM Flow's first recommendation, with stand-in quotes.
- AskFabric: one question on PM Flow, with a close-up of the answer and its first citation before the Sources list.

## Notes

- There is deliberately no motion blur, light leak or text shine. They were tried in
  November 2026 and taken out:
  - `CameraMotionBlur` blends a stack of layers, which washed out and tinted frames as it
    switched on and off.
  - `HtmlInCanvasMotionBlur` fails to render on Windows in 4.0.539.
  - The `@remotion/effects` light leak shifted hue from frame to frame.
- To catch flashes before shipping, run `ffmpeg ... -vf signalstats` on the web MP4 and
  look for frames whose average colour jumps away and straight back.
- Highlights are drawn as depth of field. The target is a sharp copy of the screen,
  clipped to its box and lifted off a blurred, faded page.
  - Small targets inside a focused one use `ring: true`.
  - Back-to-back highlights share one focus span, so the page doesn't sharpen between
    them.
- The intro rings must stay strong enough to survive the web encode. At their earlier
  strength they sat 2–3 brightness levels off the paper and vanished.
- Remotion needs a Company License for organizations with more than 3 employees.
