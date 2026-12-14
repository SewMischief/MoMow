// Soft, optional sound, made on the fly with Web Audio (no sound files to download):
// footsteps on grass, machine wheels, a paint hiss, a tick when a task completes,
// and distant birds. iOS only allows sound after a tap, so it starts on the first touch.
const KEY = 'momow.muted';

export function createSound() {
  let ctx = null, master = null, hiss = null, rumble = null, birdIn = 4;
  let on = localStorage.getItem(KEY) !== '1';

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ctx.destination);
    hiss = loop(noise(), 'bandpass', 3500, 0.8);
    rumble = loop(noise(), 'lowpass', 160, 0.7);
  }
  addEventListener('pointerdown', start, { capture: true });
  addEventListener('keydown', start, { capture: true });

  function noise() {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // A looping noise through a filter, silent until its gain is raised.
  function loop(buffer, type, freq, q) {
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    return g;
  }
  function blip(freq, to, len, vol, type = 'sine', at = 0) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
  }
  function step() {
    const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = hissBuf || (hissBuf = noise());
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.5, 0.1);
  }
  let hissBuf = null, lastPhase = 0;

  return {
    get on() { return on; },
    toggle() {
      on = !on; localStorage.setItem(KEY, on ? '0' : '1');
      if (master) master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.05);
      return on;
    },
    tick() { if (ctx && on) { blip(1320, 1760, 0.12, 0.25); blip(1760, 2200, 0.15, 0.2, 'sine', 0.09); } },
    // Once per frame: speed in yd/s, walk phase, whether paint flows, and the tool.
    update(dt, { speed, phase, painting, tool }) {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      hiss.gain.setTargetAtTime(painting && tool !== 'mower' ? (tool === 'line' ? 0.05 : 0.09) : 0, t, 0.05);
      rumble.gain.setTargetAtTime(speed > 0.1 && (tool === 'line' || tool === 'mower') ? Math.min(1, speed / 2) * (tool === 'mower' && painting ? 0.6 : 0.3) : 0, t, 0.1);
      if (Math.floor(phase / Math.PI) !== Math.floor(lastPhase / Math.PI) && speed > 0.1) step();
      lastPhase = phase;
      if ((birdIn -= dt) <= 0) {
        birdIn = 5 + Math.random() * 10;
        const f = 2600 + Math.random() * 1200;
        for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) blip(f, f * 1.35, 0.09, 0.04, 'sine', i * 0.13);
      }
    },
  };
}
