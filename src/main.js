import { createStage } from './core/stage.js';
import { buildFootball } from './arenas/football/scene.js';

const stage = createStage(document.getElementById('view'));
const arena = buildFootball(stage);

const { position, target } = arena.startView;
stage.camera.position.set(...position);
stage.camera.lookAt(...target);
stage.focus(target[0], target[2]);

// Lets the smoke test know the first frame is drawn.
stage.onTick(() => { window.__ready = true; });
window.__stage = stage;
