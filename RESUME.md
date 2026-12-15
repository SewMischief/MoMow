# Resume notes (for the next build session)

Mo' Mow is built in milestones from the builder handoff doc, one PR each, stacked: each PR's base is the previous milestone branch. Nothing goes live until Goldy says "make it so" (there is no deploy workflow yet on purpose).

## Where we are (Dec 14, 2026)
- Done: M0 skeleton (PR 1), M1 field and scene (PR 2), M2 painting core (PR 3), M3 walking and touch controls (PR 4), M4 jobs and clipboard (PR 5).
- Next: **M5 Stencil and Spray**. Then M6 Mower, M7 Finish.

## Next steps for M5
- Branch `m5-stencil-spray` from `m4-jobs-hud`.
- Spray tool: freehand soft round spray, overspray lowers neatness. Touch-ups task (always open, never completes) uses it.
- Stencil tool: tap a guide to drop the stencil, scrub to paint; paint lands only inside the cut-out (clip strokes to the glyph polygons; coverage already supports targets from `markPolygons`).
- Goldy's asks: several free OFL fonts to pick from (self-hosted, lazy-loaded when the stencil tool opens), and move, resize, and rotate the stencil before painting. Glyph outlines come from `scripts/make-glyphs.mjs`.
- OTTERS needs its white outline as a second target; midfield otter-head logo is not made yet.
- Unlock tools in `READY_TOOLS` in `src/main.js`.

## How Goldy works
- Comms doc: https://claude.ai/artifact/7psh56fqPTsrp4gvp17Tbw (icons, Oxford comma, framed pictures A/B/C with yellow badge, one topic at a time).
- Status page (update after every milestone): https://claude.ai/artifact/AZ1JUsk5YqhyC7sc9GJjpq
- Review pictures and the status page source live in the Claude project folder `momow-review/`.

## Testing here
- `npm test` (unit), `npm run build`, then `CHROME_PATH=/usr/bin/google-chrome npx playwright test` in a cloud session (software 3D is slow; timeouts are 150 s).
