# Resume notes (for the next build session)

Mo' Mow is built in milestones from the builder handoff doc, one PR each, stacked: each PR's base is the previous milestone branch. Nothing goes live until Goldy says "make it so" (there is no deploy workflow yet on purpose).

## Where we are (Dec 14, 2026)
- Done: M0 skeleton (PR 1), M1 field and scene (PR 2), M2 painting core (PR 3), M3 walking and touch controls (PR 4), M4 jobs and clipboard (PR 5).
- M5 Stencil and Spray: built and tested on branch `m5-stencil-spray` (all 34 unit and 12 smoke tests pass). Pictures E to E4 in `momow-review/m5/`. Still to do: open PR 6 (base `m4-jobs-hud`), update the status page, post pictures to Goldy.
- M6 Mower: built on branch `m6-mower` (PR 7, base `m5-stencil-spray`). Pictures F to F3 in `momow-review/m6/`.
- M7 Finish: built on branch `m7-finish` (PR 8, base `m6-mower`). All of v1 is now built. 47 unit and 24 smoke tests pass.
- Next: Goldy reviews PRs 1 to 8 and merges them in order. Nothing goes live until he says "make it so"; then add a GitHub Pages deploy workflow (it was removed on purpose).

## What M7 added
- Save (`src/core/save.js`): one slot per job in localStorage, versioned JSON with an FNV-1a checksum, `MIGRATE` table for old versions. Saves after each task and when the app goes to the background. Stores task states, every paint stroke (`painting.snapshot/restore`, stencil sessions included), and the lean texture (run-length encoded).
- Score (`src/core/score.js`): neatness, coverage, straightness, 1 to 3 stars. Touch-up spray never lowers neatness (coverage `free` mask). Finish: 7 s camera sweep, then the score card (shown once; "Keep painting" or "Start job over").
- Sound (`src/core/sound.js`): synthesized with Web Audio, no files. Starts on first touch (iOS rule). Mute switch in the pause menu (saved).
- Pause menu: Sound on/off, Start job over. Portrait shows a turn-your-phone card and pauses. One-time "Add to Home Screen" tip on iPhone/iPad Safari.
- Offline: `scripts/offline.js` Vite plugin writes `sw.js` (cache-first, `ignoreVary` because module scripts send Origin).

## What M6 added
- Lean texture (`src/core/lean.js`, 4 cells/yd, nearest filter): R,G = grass lean, B = cut. Ground shader (`shadeByLean` in `src/core/ground.js`) shades by lean vs view direction, so stripes flip as the camera orbits. Old vertex-colour stripes removed; "Grass is good" starts with lean bands every 5 yd.
- Mower model (`mower()`, 1.4 yd deck) and walker rig `mower`.
- Start card (`ui.askStart`): "Mow first" makes the grass shaggy and adds the optional Mow task (region x 40 to 60). Hidden optional tasks show as "+ Mow the field" on the clipboard (`runner.add`). Optional tasks never block finishing.
- Mowing has no Undo (by design for now).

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
