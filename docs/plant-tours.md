# Canadian plant tours

The public gallery lives at `/plant-tours`. A link such as `/plant-tours?tour=saskatoon-recovery` opens the corresponding player. The homepage and Partnerships keep their existing long-form walkthroughs.

## Content and playback

Each of the 22 entries in [tours.json](../client/src/plantTours/tours.json) has primary references, a bilingual title and summary, four time-coded stages and English captions. The transcripts and search text come from those captions. Public descriptions informed the process explanations. Equipment, relative sizes and layouts are educational illustrations. The Winnipeg North End and Riverhead project updates describe dated milestones. Recheck their sources before changing a project's status.

The audio uses a synthetic English voice generated locally with the [Kokoro 82M model](https://huggingface.co/hexgrad/Kokoro-82M). Interactive 3D downloads one narration track per opened tour. Both film editions carry the same English narration and visible captions. The gallery needs no runtime speech service.

The 3D assembly code lives in [plantTours](../client/src/plantTours). Each chapter uses one model. The viewer loads Three.js on demand, follows the audio clock, and stops automatic movement when reduced motion is requested. A matching image is available for every chapter if WebGL is unavailable. Keep the MP3, cue times, model, stage illustration and assembled cover in sync when editing.

## Enable both film editions in Manus

The interactive experience works without a film host. Setting `VITE_PLANT_FILM_BASE` at build time enables the two film modes for every tour. Cutaway films open by default. Original films and Interactive 3D remain available from the gallery and inside the player. Each mode uses the same chapter clock. Opening a direct link starts paused.

The [media tag](https://github.com/aybello/echelon-ai-tutor/tree/plant-tour-films-v1) points to a separate commit containing only the 44 MP4s and their checksums. Keep the application on its release branch. Never merge or check out the media tag as the app. Start from the app checkout with this PR applied and project dependencies installed. Allow 2 GB of free temporary space.

1. Fetch and extract the exact films into a temporary directory. Run in Bash from the project root. The first installer invocation verifies all files against [the app manifest](../scripts/plant-films.json) without uploading anything.

   ```bash
   set -euo pipefail
   media="$(mktemp -d)"
   git fetch --no-tags https://github.com/aybello/echelon-ai-tutor.git refs/tags/plant-tour-films-v1
   test "$(git rev-parse FETCH_HEAD)" = fcc4a00276bf29ef02cc942005938978ddf074b7
   git archive FETCH_HEAD films | tar -x -C "$media"
   node --import tsx scripts/install-plant-films.ts "$media/films"
   ```

2. From the same shell in the target Manus project, run the explicit upload once. This uses the current project's server-side `MANUS_API_URL` and `MANUS_API_KEY` with the storage presign APIs. The legacy Forge upload endpoint writes to a different storage space and must not be used for these public gateway links. The installer verifies every file before writing, then checks a real `video/mp4` byte-range response after each upload. Repeating the command writes the same 44 versioned keys.

   ```bash
   node --import tsx scripts/install-plant-films.ts "$media/films" --upload
   ```

3. After all 44 uploads succeed, rebuild with `pnpm build`. The production build script persistently supplies the public setting `VITE_PLANT_FILM_BASE=/manus-storage/public/plant-tours/films-v1` when the variable is not provided. An explicit value overrides it, including an empty value. No storage credential is included in this setting. Keep storage credentials server-side. The existing storage proxy redirects to the approved media origin. A same-origin static root with the same filenames and byte-range support also works.
4. Before publishing, verify the new covers at `/plant-tours` and play both versions of `saskatoon-recovery`. Check the final media response after redirects for `video/mp4` and HTTP 206 on a byte-range request. Check the first and last chapter of both films and switch to Interactive 3D while paused. If media hosting fails, run `VITE_PLANT_FILM_BASE='' pnpm build` to restore the interactive-only gallery.

Use `/plant-tours?edition=cutaway&tour=saskatoon-recovery`, `?edition=original` or `?edition=interactive` to select an edition. The separate optional `VITE_PLANT_VIDEO_BASE` continues to point to the original download host for `Echelon-plant-tours.zip` and individual original MP4 downloads in interactive mode. The media tag does not contain that ZIP. Leave the download variable unset unless the archive is hosted.

## Checks

Follow the [test guide](test-safety.md). Include `client/src/plantTours/library.test.ts`, the TrainingShowcase tests, `server/discoverySsr.test.ts` and `e2e/plant-tours.spec.ts`. Run `e2e/plant-tour-films.spec.ts` with the same `VITE_PLANT_FILM_BASE` set for the local app and browser runner, using local media fixtures. Verify narration, captions, scrubbing, chapter changes, rotate, zoom, reset, phone layout, keyboard dismissal and fallback behaviour. Keep the MP3, films, cue times, models and covers in sync when editing.
