import './style.css';
import { createStage } from './core/stage.js';
import { createPainting } from './core/painting.js';
import { createWalker } from './core/walker.js';
import { createFollowCamera } from './core/camera.js';
import { bindCameraGestures } from './core/gestures.js';
import { guideAssist } from './core/assist.js';
import { guideSegments } from './core/markings.js';
import { maybeStats } from './core/stats.js';
import { createControls } from './ui/controls.js';
import { buildFootball } from './arenas/football/scene.js';
import { footballMarks } from './arenas/football/markings.js';
import { SUNDAY_SETUP, todoMarks } from './arenas/football/jobs.js';
import { createJobRunner, TOOL_ACTION } from './core/jobs.js';
import { PAINTS } from './library/palette.js';

const canvas = document.getElementById('view');
const stage = createStage(canvas);
const job = SUNDAY_SETUP;
const marks = footballMarks();
const todo = todoMarks(job);
const arena = buildFootball(stage, { guides: new Set(todo) });
const painting = createPainting(stage, { palette: PAINTS, area: job.area, marks, todo });
const READY_TOOLS = new Set(['line']); // stencil, spray, and mower arrive in later milestones
const runner = createJobRunner(job, painting.progress, { available: (t) => READY_TOOLS.has(t.tool) });
for (const t of runner.tasks) t.locked = !READY_TOOLS.has(t.tool);
let guides = [];

const walker = createWalker(stage, arena.startPose, PAINTS.red);
walker.state.bounds = { x0: -64, x1: 64, z0: -30, z1: 30 };
const cam = createFollowCamera(stage, { yaw: Math.PI + 0.45, pitch: 0.5, across: 18 });
bindCameraGestures(canvas, cam);

const TOOL_WIDTH = { line: 1 / 6, spray: 0.35, stencil: 0.5, mower: 0.6 };
const tool = { color: 'white', width: TOOL_WIDTH.line, tool: 'line' };
const ui = createControls(document.getElementById('ui'), {
  paints: PAINTS,
  onUndo: () => { painting.undo(); refreshTask(); ui.setUndo(painting.canUndo()); },
  onPickTask: (id) => { if (runner.select(id)) startTask(); },
  onPickColor: (c) => { tool.color = c; ui.setCans(true, c); },
});
ui.setJob(job.name);

// The current task picks the tool, the colour, and the guides that assist follows.
function startTask() {
  const t = runner.current;
  tool.tool = t.tool; tool.width = TOOL_WIDTH[t.tool]; tool.color = t.color;
  guides = guideSegments(marks, t.marks);
  painting.newTask();
  ui.setAction(TOOL_ACTION[t.tool]);
  ui.setCans(t.tool !== 'mower', t.color);
  ui.setUndo(false);
  ui.setTasks(runner.tasks, t);
}
function refreshTask() {
  const before = runner.current;
  if (runner.check() === 'done') { ui.setTasks(runner.tasks, runner.current); ui.celebrate(before.id); startTask(); ui.celebrate(before.id); }
  else ui.setTasks(runner.tasks, runner.current);
}
startTask();

// Keyboard extras (touch is the main way to play).
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
const key = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);

let painting_ = false, since = 0;
stage.onTick((dt) => {
  const inp = ui.input;
  const live = !inp.paused && !inp.arranging;
  let sx = inp.steerX + key('d', 'arrowright') - key('a', 'arrowleft');
  let sy = inp.steerY + key('w', 'arrowup') - key('s', 'arrowdown');
  if (!live) sx = sy = 0;
  const [fx, fz] = cam.forward();
  let wx = -fz * sx + fx * sy, wz = fx * sx + fz * sy; // screen right * sx + screen up * sy
  const wantPaint = live && (inp.action || keys.has(' '));

  let px = 0, pz = 0;
  if (wantPaint && inp.assist && Math.hypot(wx, wz) > 0.05) {
    const s = walker.state, n = walker.nozzle;
    const a = guideAssist(guides, n.x, n.z, s.hx, s.hz);
    if (a.on) {
      const m = Math.min(1, Math.hypot(wx, wz));
      wx += (a.dirX * m - wx) * 0.6; wz += (a.dirZ * m - wz) * 0.6;
      px = a.pullX; pz = a.pullZ;
    }
  }
  walker.update(dt, wx, wz, px, pz);
  cam.update(dt, walker.state.x, walker.state.z);

  if (wantPaint && !painting_) { painting.begin(tool.color, tool.width, tool.tool); painting_ = true; }
  if (painting_) {
    painting.add(walker.nozzle.x, walker.nozzle.z);
    if ((since += dt) > 0.3) { since = 0; refreshTask(); }
  }
  if (!wantPaint && painting_) { painting.end(); painting_ = false; refreshTask(); ui.setUndo(painting.canUndo()); }
});

// Hooks for the smoke and speed tests.
stage.onTick(() => { window.__ready = true; });
Object.assign(window, { __runner: runner, __stage: stage, __painting: painting, __walker: walker, __cam: cam, __ui: ui });
maybeStats(stage);
