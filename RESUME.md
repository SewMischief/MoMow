# Resume notes (for the next build session)

Mo' Mow is built in milestones from the builder handoff doc, one PR each, stacked: each PR's base is the previous milestone branch. Nothing goes live until Goldy says "make it so" (there is no deploy workflow yet on purpose).

## Where we are (Dec 14, 2026)
- Done: M0 skeleton (PR 1), M1 field and scene (PR 2), M2 painting core (PR 3), M3 walking and touch controls (PR 4), M4 jobs and clipboard (PR 5).
- M5 Stencil and Spray: built and tested on branch `m5-stencil-spray` (all 34 unit and 12 smoke tests pass). Pictures E to E4 in `momow-review/m5/`. Still to do: open PR 6 (base `m4-jobs-hud`), update the status page, post pictures to Goldy.
- Next after M5: **M6 Mower** (optional Mow task, stripes, start-of-job choice card), then M7 Finish (score card, camera sweep, save with checksum, sound, mute, portrait card, offline).

## What M5 added
- 4 OFL stencil fonts (`src/library/fonts/`, lazy-loaded: Round, College, Slab, Tall).
- Stencil board (`src/core/stencil.js`): drag to move, bigger/smaller, turn 15°, font, Reset, Ready. Controller in `src/core/stencilTool.js` (one mark at a time, lifts at 95%).
- Masking: each laid stencil is a GPU stencil-buffer session in `src/core/painting.js` plus a coverage cell mask (`stroke.clip`). Renderer has `stencil: true`.
- Coverage raster is now a scanline fill (OTTERS 560 ms -> 12 ms).
- Spray can rig in `src/core/walker.js` (`setTool`), touch-ups width 0.35.
- Number ids split: `num-40-near`, `num-40-far`.
- Later ideas: OTTERS white outline as second target, midfield otter logo, finger-scrub painting for stencils.

## How Goldy works
- Comms doc: https://claude.ai/artifact/7psh56fqPTsrp4gvp17Tbw (icons, Oxford comma, framed pictures A/B/C with yellow badge, one topic at a time).
- Status page (update after every milestone): https://claude.ai/artifact/AZ1JUsk5YqhyC7sc9GJjpq
- Review pictures and the status page source live in the Claude project folder `momow-review/`.

## Testing here
- `npm test` (unit), `npm run build`, then `CHROME_PATH=/usr/bin/google-chrome npx playwright test` in a cloud session (software 3D is slow; timeouts are 150 s).
