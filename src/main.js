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
import { createStencilBoard } from './core/stencil.js';
import { createStencilTool } from './core/stencilTool.js';
import { groundPoint } from './core/pick.js';
import { PAINTS } from './library/palette.js';
import { MOWER_WIDTH } from './library/models.js';
import { saveGame, loadGame, clearGame } from './core/save.js';
import { scoreJob } from './core/score.js';
import { createSound } from './core/sound.js';

const canvas = document.getElementById('view');
const stage = createStage(canvas);
const job = SUNDAY_SETUP;
const marks = footballMarks();
const todo = todoMarks(job);
const arena = buildFootball(stage, { guides: new Set(todo) });
const painting = createPainting(stage, { palette: PAINTS, area: job.area, marks, todo });
const READY_TOOLS = new Set(['line', 'stencil', 'spray', 'mower']);
const lean = arena.lean;
const progressOf = (id) => (id === '@mow' ? lean.progress() : painting.progress(id));
const runner = createJobRunner(job, progressOf, { available: (t) => READY_TOOLS.has(t.tool) });
for (const t of runner.tasks) t.locked = !READY_TOOLS.has(t.tool);
let guides = [];

const walker = createWalker(stage, arena.startPose, PAINTS.red);
walker.state.bounds = { x0: -64, x1: 64, z0: -30, z1: 30 };
const cam = createFollowCamera(stage, { yaw: Math.PI + 0.45, pitch: 0.5, across: 18 });

// Stencils: a board the player lays down, then paints through.
const a = job.area;
const board = createStencilBoard(stage, { bounds: { x0: a.x0 + 1, z0: a.z0 + 1, x1: a.x1 - 1, z1: a.z1 - 1 } });
const stencil = createStencilTool({ painting, board, marks, onChange: (st) => showStencil(st) });
bindCameraGestures(canvas, cam, {
  // In place mode, a finger that lands on the stencil slides it instead of turning the view.
  grab(e) {
    if (stencil.state.mode !== 'place' || ui.input.arranging || ui.input.paused) return null;
    const p = groundPoint(stage, e.clientX, e.clientY);
    if (!p || !board.hit(p[0], p[1])) return null;
    const ox = board.state.x - p[0], oz = board.state.z - p[1];
    return { move(ev) { const q = groundPoint(stage, ev.clientX, ev.clientY); if (q) board.moveTo(q[0] + ox, q[1] + oz); } };
  },
});

const sound = createSound();
const TOOL_WIDTH = { line: 1 / 6, spray: 0.35, stencil: 1, mower: 0.6 };
const tool = { color: 'white', width: TOOL_WIDTH.line, tool: 'line' };
const ui = createControls(document.getElementById('ui'), {
  paints: PAINTS,
  onUndo: () => { painting.undo(); refreshTask(); ui.setUndo(painting.canUndo()); },
  onPickTask: (id) => { if (runner.select(id)) startTask(); },
  onAddTask: (id) => { if (runner.add(id) && runner.select(id)) startTask(); },
  onPickColor: (c) => { tool.color = c; ui.setCans(true, c); },
  onStencil: (action) => stencil.act(action),
  onMenu: (m) => {
    if (m === 'restart') restart();
    if (m === 'sound') ui.setSound(sound.toggle());
  },
});
function showStencil(st) {
  ui.setStencil(st.mode, stencil.fontName, st.busy);
  ui.setActionEnabled(st.mode !== 'place');
  if (st.mode === 'paint') ui.setUndo(painting.canUndo());
}
ui.setJob(job.name);
ui.setSound(sound.on);

// The current task picks the tool, the colour, and the guides that assist follows.
function startTask() {
  const t = runner.current;
  tool.tool = t.tool; tool.width = TOOL_WIDTH[t.tool]; tool.color = t.color;
  guides = guideSegments(marks, t.marks);
  painting.newTask();
  walker.setTool(t.tool);
  ui.setAction(TOOL_ACTION[t.tool]);
  ui.setCans(t.tool === 'line' || t.tool === 'spray', t.color);
  if (t.tool === 'stencil') stencil.start(t); else stencil.stop();
  if (t.tool === 'mower' && !t.started) { t.started = true; lean.setRegion(t.region); }
  ui.setUndo(false);
  ui.setTasks(runner.tasks, t);
}
function refreshTask() {
  if (stencil.check()) ui.setUndo(painting.canUndo());
  const before = runner.current;
  if (runner.check() === 'done') {
    ui.setTasks(runner.tasks, runner.current); ui.celebrate(before.id); startTask(); ui.celebrate(before.id);
    sound.tick();
    if (runner.finished && !game.scored) finish();
    save();
  } else ui.setTasks(runner.tasks, runner.current);
}

// ---- save and resume: one slot per job, after each task and when the app goes to the background
const game = { choice: null, scored: false };
function save() {
  if (!game.choice) return; // nothing to keep before the start card is answered
  saveGame(job.id, {
    choice: game.choice, scored: game.scored, current: runner.current.id,
    tasks: runner.tasks.map(({ id, done, hidden, progress, started }) => ({ id, done, hidden, progress, started })),
    paint: painting.snapshot(), lean: lean.snapshot(),
  });
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
addEventListener('pagehide', save);
function restart() { clearGame(job.id); game.choice = null; location.reload(); }

const saved = loadGame(job.id);
if (saved) {
  Object.assign(game, { choice: saved.choice, scored: saved.scored });
  lean.restore(saved.lean);
  for (const s of saved.tasks) Object.assign(runner.tasks.find((t) => t.id === s.id) || {}, s);
  painting.restore(saved.paint);
  runner.select(saved.current);
  startTask();
} else {
  startTask();
  // Start-of-job card: "Mow first" starts the grass shaggy and puts Mow on the clipboard.
  ui.askStart(job.name).then((choice) => {
    game.choice = choice;
    if (choice === 'mow') { lean.shaggy(); runner.add('mow'); runner.select('mow'); }
    startTask();
    save();
  });
}
// iOS can clear site data unless the game is on the Home Screen: say so once, in Safari only.
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (!standalone && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document && !localStorage.getItem('momow.homeTip')) {
  localStorage.setItem('momow.homeTip', '1');
  setTimeout(() => ui.showHomeTip(), 1200);
}

// ---- the finish: a slow camera sweep over the field, then the calm score card
let sweep = 0;
function finish() { sweep = 7; }
function showScore() {
  game.scored = true; save();
  const sc = scoreJob({ painting, marks: todo, segments: guideSegments(marks, todo) });
  ui.showScore(job.name, sc).then((c) => { if (c === 'restart') restart(); });
}

// Keyboard extras (touch is the main way to play).
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
const key = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);

let painting_ = false, since = 0, mowFrom = null;
const portrait = matchMedia('(orientation: portrait)');
stage.onTick((dt) => {
  const inp = ui.input;
  if (sweep > 0) {
    sweep -= dt;
    cam.orbit(dt * 0.4, 0);
    cam.state.across += (30 - cam.state.across) * Math.min(1, dt * 0.6);
    cam.update(dt, (job.area.x0 + job.area.x1) / 2, 0);
    if (sweep <= 0) showScore();
    return;
  }
  const live = !inp.paused && !inp.arranging && !portrait.matches;
  let sx = inp.steerX + key('d', 'arrowright') - key('a', 'arrowleft');
  let sy = inp.steerY + key('w', 'arrowup') - key('s', 'arrowdown');
  if (!live) sx = sy = 0;
  const [fx, fz] = cam.forward();
  let wx = -fz * sx + fx * sy, wz = fx * sx + fz * sy; // screen right * sx + screen up * sy
  const wantPaint = live && (inp.action || keys.has(' ')) && stencil.state.mode !== 'place';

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
  sound.update(dt, { speed: walker.state.speed, phase: walker.state.phase, painting: wantPaint, tool: tool.tool });
  cam.update(dt, walker.state.x, walker.state.z);

  if (tool.tool === 'mower') {
    const n = walker.nozzle;
    if (wantPaint && mowFrom) lean.mow(mowFrom[0], mowFrom[1], n.x, n.z, MOWER_WIDTH);
    mowFrom = wantPaint ? [n.x, n.z] : null;
    if (wantPaint && (since += dt) > 0.3) { since = 0; refreshTask(); }
    return;
  }
  if (wantPaint && !painting_) { painting.begin(tool.color, tool.width, tool.tool); painting_ = true; }
  if (painting_) {
    painting.add(walker.nozzle.x, walker.nozzle.z);
    if ((since += dt) > 0.3) { since = 0; refreshTask(); }
  }
  if (!wantPaint && painting_) { painting.end(); painting_ = false; refreshTask(); ui.setUndo(painting.canUndo()); }
});

// Hooks for the smoke and speed tests.
stage.onTick(() => { window.__ready = true; });
Object.assign(window, { __runner: runner, __stage: stage, __painting: painting, __walker: walker, __cam: cam, __ui: ui, __stencil: stencil, __board: board, __lean: lean, __finish: finish, __save: save, __pick: (id) => { if (runner.select(id)) startTask(); } });
maybeStats(stage);

// Offline play after the first visit (built game only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
