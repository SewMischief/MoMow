import { createStage } from './core/stage.js';
import { createPainting } from './core/painting.js';
import { maybeStats } from './core/stats.js';
import { buildFootball } from './arenas/football/scene.js';
import { footballMarks } from './arenas/football/markings.js';
import { SUNDAY_SETUP } from './arenas/football/jobs.js';
import { PAINTS } from './library/palette.js';

const stage = createStage(document.getElementById('view'));
const job = SUNDAY_SETUP;
const arena = buildFootball(stage, { guides: new Set(job.todo) });
const painting = createPainting(stage, { palette: PAINTS, area: job.area, marks: footballMarks(), todo: job.todo });

const { position, target } = arena.startView;
stage.camera.position.set(...position);
stage.camera.lookAt(...target);
stage.focus(target[0], target[2]);

// Hooks for the smoke and speed tests.
stage.onTick(() => { window.__ready = true; });
window.__stage = stage;
window.__painting = painting;
maybeStats(stage);
