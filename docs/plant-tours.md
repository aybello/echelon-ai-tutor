# Canadian plant tours

The public gallery lives at `/plant-tours`. A link such as `/plant-tours?tour=saskatoon-recovery` opens the corresponding player. The homepage and Partnerships keep their existing long-form walkthroughs.

## Content and playback

Each of the 22 entries in [tours.json](../client/src/plantTours/tours.json) has primary references, a bilingual title and summary, four time-coded stages and English captions. The transcripts and search text come from those captions. Public descriptions informed the process explanations. Equipment, relative sizes and layouts are educational illustrations. The Winnipeg North End and Riverhead project updates describe dated milestones. Recheck their sources before changing a project's status.

The audio uses a synthetic English voice generated locally with the [Kokoro 82M model](https://huggingface.co/hexgrad/Kokoro-82M). The runtime downloads one narration track per opened tour. The gallery needs no speech service, API keys or separate video host.

The 3D assembly code lives in [plantTours](../client/src/plantTours). Each chapter uses one model. The viewer loads Three.js on demand, follows the audio clock, and stops automatic movement when reduced motion is requested. A matching image is available for every chapter if WebGL is unavailable. Keep the MP3, cue times, model, stage illustration and assembled cover in sync when editing.

## Optional film downloads

The interactive gallery works directly from the repository. To offer downloads, put the 22 MP4 files at a public media root with each filename matching its tour ID, such as `saskatoon-recovery.mp4`. Place `Echelon-plant-tours.zip` beside them. The archive includes an offline HTML gallery, a catalogue, cover images and the films. Set `VITE_PLANT_VIDEO_BASE` to the public root URL before building. Omit this variable to hide both download options. Cross-origin hosts should use an attachment disposition for downloads. Keep the film archive outside Git.

## Checks

Run the safety-preloaded tests in [the test guide](test-safety.md). Include `client/src/plantTours/library.test.ts`, the TrainingShowcase tests, `server/discoverySsr.test.ts` and `e2e/plant-tours.spec.ts`. In a real browser, verify narration, captions, scrubbing, chapter changes, rotate, zoom, reset, mobile layout, keyboard dismissal and fallback behaviour. With a media host configured, check the individual downloads and unpack the archive to test offline playback.
