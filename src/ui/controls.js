import './ui.css';
import { capture } from '../core/capture.js';
import { loadLayout, saveLayout, resetLayout, place, fromPixels, SIZES } from './layout.js';

// On-screen touch controls: floating steer stick, hold-to-use action button, Undo,
// guide assist, a small pause menu, and arrange mode for moving and resizing controls.
const DEFAULTS = {
  stick:  { anchor: 'bl', x: 0,    y: 0,    size: 'little' },
  action: { anchor: 'br', x: 0.03, y: 0.06, size: 'little' },
  assist: { anchor: 'tr', x: 0.02, y: 0.03, size: 'little' },
  undo:   { anchor: 'tr', x: 0.02, y: 0.22, size: 'little' },
  clipboard: { anchor: 'tl', x: 0.01, y: 0.02, size: 'little' },
  cans:   { anchor: 'bc', x: 0,    y: 0.03, size: 'little' },
};
const CAN_ORDER = ['white', 'red', 'navy', 'gold', 'black'];
const can = (col) => `<svg viewBox="0 0 60 70" width="100%" height="100%"><ellipse cx="30" cy="64" rx="22" ry="4" fill="rgba(60,40,20,.25)"/><path d="M8 16 V58 Q8 64 30 64 Q52 64 52 58 V16" fill="#c9ccd2" stroke="#7d828c" stroke-width="2"/><rect x="8" y="28" width="44" height="20" fill="#faf3e2"/><circle cx="30" cy="38" r="6" fill="${col}" stroke="rgba(0,0,0,.25)"/><ellipse cx="30" cy="16" rx="22" ry="7" fill="${col}" stroke="#7d828c" stroke-width="2"/><ellipse cx="26" cy="14.5" rx="9" ry="2.2" fill="#fff" opacity=".35"/><path d="M44 18 Q45 26 43.5 30 Q42 33 44.5 34 Q47 33 46 28 Q45.5 22 47 19 Z" fill="${col}" stroke="rgba(0,0,0,.2)" stroke-width=".8"/><path d="M8 18 Q4 6 30 2 Q56 6 52 18" fill="none" stroke="#7d828c" stroke-width="2"/></svg>`;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const STICK_R = 60;
const ICON_UNDO = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>';
const ICON_CONE = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2 L19 20 H5 Z" fill="#ff8a1f"/><path d="M8.2 12h7.6" stroke="#fff" stroke-width="2.2"/><rect x="3" y="19" width="18" height="3" rx="1" fill="#ff8a1f"/></svg>';

const ICON_TURN = (flip) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${flip ? ' style="transform:scaleX(-1)"' : ''}><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M3 3v5h5"/></svg>`;
const ICON_PM = (plus) => `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M5 12h14"/>${plus ? '<path d="M12 5v14"/>' : ''}</svg>`;

const ICON_MOWER = '<svg class="ico" viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="12" width="13" height="5" rx="1.5" fill="#3f8a4a"/><circle cx="6" cy="18" r="2.2" fill="#2a2a33"/><circle cx="14" cy="18" r="2.2" fill="#2a2a33"/><path d="M15 12 L21 4" stroke="#7d828c" stroke-width="2.2" stroke-linecap="round"/></svg>';

const STAR = (on) => `<svg viewBox="0 0 24 24" width="1em" height="1em"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="${on ? '#f2c230' : '#e6dcc6'}" stroke="${on ? '#b8860b' : '#c9bca3'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const stars = (n) => [1, 2, 3].map((i) => STAR(i <= n)).join('');
const ICON_TURN_PHONE = '<svg viewBox="0 0 64 64" width="84" height="84" fill="none" stroke="#8a6f4d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><rect x="20" y="8" width="24" height="42" rx="5"/><path d="M8 40 a24 24 0 0 0 22 18"/><path d="M24 58 l6 0 l-2 -6"/></svg>';

export function createControls(root, { onUndo, onAssist, onPickTask, onAddTask, onPickColor, onStencil, onMenu, paints }) {
  root.innerHTML = `
    <div class="safe">
      <div class="ctl" id="c-stick"><div class="knob-base"></div><div class="knob"></div></div>
      <div class="ctl" id="c-action"><div class="btn">PAINT</div></div>
      <div class="ctl" id="c-assist"><div class="btn on">${ICON_CONE}<span>Guide assist</span><span class="switch"></span></div></div>
      <div class="ctl" id="c-undo"><div class="btn disabled" aria-label="Undo">${ICON_UNDO}</div></div>
      <div class="ctl" id="c-clipboard"><div class="clip"></div><div class="paper"></div></div>
      <div class="ctl" id="c-cans">${CAN_ORDER.map((c) => `<div class="can" data-c="${c}">${can(paints[c])}</div>`).join('')}</div>
      <button class="btn" id="menu-btn" aria-label="Pause">II</button>
      <div class="stencil-bar">
        <div class="place">
          <div class="btn font" data-s="font">Aa <span></span></div>
          <div class="btn" data-s="smaller" aria-label="Smaller">${ICON_PM(false)}</div>
          <div class="btn" data-s="bigger" aria-label="Bigger">${ICON_PM(true)}</div>
          <div class="btn" data-s="left" aria-label="Turn left">${ICON_TURN(false)}</div>
          <div class="btn" data-s="right" aria-label="Turn right">${ICON_TURN(true)}</div>
          <div class="btn" data-s="reset">Reset</div>
          <div class="btn go" data-s="ready">Ready</div>
        </div>
        <div class="hint">Drag the stencil to move it</div>
        <div class="paint"><div class="btn" data-s="move">Move stencil</div></div>
      </div>
      <div class="arrange-bar"><div class="btn" data-a="reset">Reset layout</div><div class="btn" data-a="done">Done</div></div>
      <div class="size-pick"><div class="btn" data-s="little">Little</div><div class="btn" data-s="big">Big</div></div>
      <div class="panel" id="start"><h2></h2><div class="btn" data-start="mow">${ICON_MOWER} Mow first</div><div class="btn go" data-start="paint">Grass is good, start painting</div></div>
      <div class="panel" id="menu"><h2>Paused</h2><div class="btn" data-m="resume">Resume</div><div class="btn" data-m="arrange">Move buttons</div><div class="btn" data-m="sound">Sound: <span>On</span></div><div class="btn" data-m="restart">Start job over</div></div>
      <div class="panel" id="score"><h2></h2><div class="big-stars"></div><div class="rows"></div><div class="btn go" data-score="keep">Keep painting</div><div class="btn" data-score="restart">Start job over</div></div>
      <div class="panel" id="home-tip"><h2>Keep your progress</h2><p>Add Mo' Mow to your Home Screen: tap Share, then "Add to Home Screen".</p><div class="btn go" data-tip="ok">OK</div></div>
      <div id="portrait"><div class="card">${ICON_TURN_PHONE}<div>Turn your phone sideways</div></div></div>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const safe = $('.safe');
  const els = { stick: $('#c-stick'), action: $('#c-action'), assist: $('#c-assist'), undo: $('#c-undo'), clipboard: $('#c-clipboard'), cans: $('#c-cans') };
  const input = { steerX: 0, steerY: 0, action: false, assist: true, arranging: false, paused: false };
  let layout = loadLayout(DEFAULTS);

  // ---- placement (CSS transforms only)
  function layoutAll() {
    const w = safe.clientWidth, h = safe.clientHeight;
    for (const [id, el] of Object.entries(els)) {
      const r = layout[id], k = SIZES[r.size];
      const [x, y] = place(r, w, h, el.offsetWidth * k, el.offsetHeight * k);
      el.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    }
  }
  window.addEventListener('resize', () => { layout = loadLayout(DEFAULTS); layoutAll(); });
  requestAnimationFrame(layoutAll);
  document.fonts?.ready.then(layoutAll);

  // ---- steer stick: appears where the thumb lands inside its area
  const base = els.stick.querySelector('.knob-base'), knob = els.stick.querySelector('.knob');
  let stickId = null, ox = 0, oy = 0;
  els.stick.addEventListener('pointerdown', (e) => {
    if (input.arranging || stickId !== null) return;
    stickId = e.pointerId; capture(els.stick, e);
    const k = SIZES[layout.stick.size], r = els.stick.getBoundingClientRect();
    ox = (e.clientX - r.left) / k; oy = (e.clientY - r.top) / k;
    base.style.left = knob.style.left = ox + 'px'; base.style.top = knob.style.top = oy + 'px';
    els.stick.classList.add('steering');
  });
  els.stick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const k = SIZES[layout.stick.size], r = els.stick.getBoundingClientRect();
    let dx = (e.clientX - r.left) / k - ox, dy = (e.clientY - r.top) / k - oy;
    const d = Math.hypot(dx, dy);
    if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.steerX = dx / STICK_R; input.steerY = -dy / STICK_R;
  });
  const stickUp = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null; input.steerX = input.steerY = 0;
    knob.style.transform = ''; els.stick.classList.remove('steering');
  };
  els.stick.addEventListener('pointerup', stickUp);
  els.stick.addEventListener('pointercancel', stickUp);

  // ---- action button (hold)
  const actionBtn = els.action.firstElementChild;
  const actionUp = () => { input.action = false; actionBtn.classList.remove('pressed'); };
  els.action.addEventListener('pointerdown', (e) => {
    if (input.arranging) return;
    capture(els.action, e); input.action = true; actionBtn.classList.add('pressed');
  });
  els.action.addEventListener('pointerup', actionUp);
  els.action.addEventListener('pointercancel', actionUp);

  // ---- taps
  const tap = (el, fn) => el.addEventListener('pointerup', (e) => { if (!input.arranging) fn(e); });
  tap(els.undo, () => onUndo());
  tap(els.assist, () => { input.assist = !input.assist; els.assist.firstElementChild.classList.toggle('on', input.assist); onAssist?.(input.assist); });

  // ---- clipboard: tap the title to open or close the list, tap an open task to pick it
  const paper = els.clipboard.querySelector('.paper');
  let clipOpen = window.innerHeight > 500, lastTasks = null, lastCurrent = null;
  function renderTasks(tasks, current) {
    lastTasks = tasks; lastCurrent = current;
    const rows = (clipOpen ? tasks : tasks.filter((t) => t === current)).map((t) => {
      if (t.hidden) return `<div class="task add" data-t="${esc(t.id)}"><span class="box">+</span><span class="name">${t.tool === 'mower' ? ICON_MOWER : ''}${esc(t.name)}</span></div>`;
      const st = t.done ? 'done' : t === current ? 'now' : t.locked ? 'locked' : 'todo';
      const pct = !t.done && !t.always && t === current ? `<i style="width:${Math.round(t.progress * 100)}%"></i>` : '';
      return `<div class="task ${st}" data-t="${esc(t.id)}"><span class="box"></span><span class="name">${t.tool === 'mower' ? ICON_MOWER : ''}${esc(t.name)}${pct ? `<span class="prog">${pct}</span>` : ''}</span></div>`;
    }).join('');
    paper.innerHTML = `<div class="title">${esc(paper.dataset.job || '')}<span class="more">${clipOpen ? '▴' : '▾'}</span></div>${rows}`;
    layoutAll();
  }
  els.clipboard.addEventListener('pointerup', (e) => {
    if (input.arranging) return;
    const row = e.target.closest('.task');
    if (row && clipOpen && row.classList.contains('add')) { onAddTask?.(row.dataset.t); if (window.innerHeight <= 500) clipOpen = false; }
    else if (row && clipOpen && !row.classList.contains('done') && !row.classList.contains('locked')) { onPickTask(row.dataset.t); if (window.innerHeight <= 500) clipOpen = false; }
    else if (!row || !clipOpen) clipOpen = !clipOpen;
    if (lastTasks) renderTasks(lastTasks, lastCurrent);
  });

  // ---- paint cans
  els.cans.addEventListener('pointerup', (e) => {
    if (input.arranging) return;
    const c = e.target.closest('.can')?.dataset.c;
    if (c) onPickColor(c);
  });

  // ---- stencil bar: shown while a stencil task is on
  const bar = $('.stencil-bar');
  bar.addEventListener('click', (e) => {
    const a = e.target.closest('[data-s]')?.dataset.s;
    if (a && !input.arranging && !input.paused) onStencil?.(a);
  });

  // ---- start-of-job card: mow first, or go straight to painting
  const start = $('#start');
  let startDone = null;
  start.addEventListener('click', (e) => {
    const c = e.target.closest('[data-start]')?.dataset.start;
    if (!c || !startDone) return;
    start.classList.remove('open'); input.paused = false;
    startDone(c); startDone = null;
  });

  // ---- score card and the one-time Home Screen tip
  const score = $('#score'), tip = $('#home-tip');
  let scoreDone = null;
  score.addEventListener('click', (e) => {
    const c = e.target.closest('[data-score]')?.dataset.score;
    if (!c) return;
    score.classList.remove('open'); input.paused = false;
    scoreDone?.(c); scoreDone = null;
  });
  tip.addEventListener('click', (e) => { if (e.target.closest('[data-tip]')) { tip.classList.remove('open'); input.paused = false; } });

  // ---- pause menu and arrange mode
  const menu = $('#menu');
  $('#menu-btn').addEventListener('click', () => { input.paused = true; menu.classList.add('open'); });
  menu.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    const btn = e.target.closest('[data-m]');
    if (btn.dataset.m === 'sound') { onMenu?.('sound'); return; } // stays open
    menu.classList.remove('open'); input.paused = false;
    if (m === 'arrange') setArranging(true);
    if (m === 'restart') onMenu?.('restart');
  });
  const sizePick = $('.size-pick');
  let picked = null;
  function setArranging(on) {
    input.arranging = on; root.classList.toggle('arranging', on);
    sizePick.classList.remove('open'); actionUp();
  }
  $('.arrange-bar').addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'done') { saveLayout(layout); setArranging(false); }
    if (a === 'reset') { resetLayout(); layout = loadLayout(DEFAULTS); layoutAll(); sizePick.classList.remove('open'); }
  });
  sizePick.addEventListener('click', (e) => {
    const s = e.target.dataset.s;
    if (!s || !picked) return;
    layout[picked] = { ...layout[picked], size: s };
    layoutAll(); showSizePick(picked);
  });
  function showSizePick(id) {
    picked = id;
    if (id === 'stick') { sizePick.classList.remove('open'); return; } // the stick area has no size toggle
    const r = els[id].getBoundingClientRect(), sr = safe.getBoundingClientRect();
    sizePick.style.left = Math.max(0, Math.min(sr.width - 170, r.left - sr.left)) + 'px';
    sizePick.style.top = (r.top - sr.top > 70 ? r.top - sr.top - 58 : r.bottom - sr.top + 10) + 'px';
    for (const b of sizePick.children) b.classList.toggle('sel', b.dataset.s === layout[id].size);
    sizePick.classList.add('open');
  }
  for (const [id, el] of Object.entries(els)) {
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (!input.arranging) return;
      e.stopPropagation(); capture(el, e);
      const k = SIZES[layout[id].size], r = el.getBoundingClientRect(), sr = safe.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: r.left - sr.left, y: r.top - sr.top, k, moved: false };
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (!drag.moved) return;
      const w = safe.clientWidth, h = safe.clientHeight, cw = el.offsetWidth * drag.k, ch = el.offsetHeight * drag.k;
      layout[id] = fromPixels(layout[id], drag.x + dx, drag.y + dy, w, h, cw, ch);
      layoutAll(); sizePick.classList.remove('open');
    });
    el.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) showSizePick(id);
      drag = null;
    });
  }

  return {
    input,
    setAction(label) { actionBtn.textContent = label; },
    setSound(on) { menu.querySelector('[data-m="sound"] span').textContent = on ? 'On' : 'Off'; },
    // Calm score card; resolves to 'keep' or 'restart'.
    showScore(name, sc) {
      const row = (label, v) => `<div class="row"><span>${label}</span><span class="bar"><i style="width:${Math.round(v * 100)}%"></i></span><span class="pct">${Math.round(v * 100)}%</span></div>`;
      score.querySelector('h2').textContent = `${name}: done!`;
      score.querySelector('.big-stars').innerHTML = stars(sc.stars);
      score.querySelector('.rows').innerHTML = row('Neatness', sc.neatness) + row('Coverage', sc.coverage) + row('Straightness', sc.straightness);
      score.classList.add('open'); input.paused = true;
      return new Promise((res) => { scoreDone = res; });
    },
    showHomeTip() { tip.classList.add('open'); input.paused = true; },
    askStart(jobName) {
      start.querySelector('h2').textContent = jobName;
      start.classList.add('open'); input.paused = true;
      return new Promise((res) => { startDone = res; });
    },
    setActionEnabled(on) { actionBtn.classList.toggle('disabled', !on); },
    // mode: 'off' | 'place' | 'paint'. font: the font's name. busy: a font is loading.
    setStencil(mode, font = '', busy = false) {
      bar.dataset.mode = mode;
      bar.querySelector('.font span').textContent = busy ? '…' : font;
    },
    setUndo(enabled) { els.undo.firstElementChild.classList.toggle('disabled', !enabled); },
    setAssistActive(on) { els.assist.dataset.active = on ? '1' : ''; },
    setJob(name) { paper.dataset.job = name; },
    setTasks: renderTasks,
    // Bounce the checkbox of a task that just finished.
    celebrate(id) {
      const box = paper.querySelector(`[data-t="${CSS.escape(id)}"] .box`);
      if (box) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
    },
    setCans(visible, color) {
      els.cans.style.visibility = visible ? '' : 'hidden';
      for (const c of els.cans.children) c.classList.toggle('sel', c.dataset.c === color);
    },
  };
}
