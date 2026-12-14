import { capture } from './capture.js';
// Camera gestures on the 3D view: drag (one or two fingers) orbits, pinch zooms.
// Mouse wheel zooms too, as an extra.
// grab(e): optional; may return { move(e), end() } to take a one-finger drag
// for something else (like sliding a stencil) instead of orbiting.
export function bindCameraGestures(canvas, cam, { grab } = {}) {
  const pts = new Map();
  let held = null;
  let lastMid = null, lastDist = 0;
  const mid = () => {
    const p = [...pts.values()];
    if (p.length === 1) return [p[0].x, p[0].y];
    return [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2];
  };
  const spread = () => { const p = [...pts.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };
  const reset = () => { lastMid = pts.size ? mid() : null; lastDist = spread(); };

  canvas.addEventListener('pointerdown', (e) => {
    if (held) return;
    const g = !pts.size && grab?.(e);
    if (g) { held = { id: e.pointerId, g }; capture(canvas, e); return; }
    if (pts.size >= 2) return;
    capture(canvas, e);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    reset();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (held && e.pointerId === held.id) { held.g.move(e); return; }
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    const m = mid(), h = canvas.clientHeight || 1;
    if (lastMid) cam.orbit(-(m[0] - lastMid[0]) / h * 2.5, (m[1] - lastMid[1]) / h * 1.5);
    const d = spread();
    if (d && lastDist) cam.zoom(lastDist / d);
    lastMid = m; lastDist = d;
  });
  const up = (e) => {
    if (held && e.pointerId === held.id) { held.g.end?.(); held = null; return; }
    if (pts.delete(e.pointerId)) reset();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom(Math.exp(e.deltaY * 0.0015)); }, { passive: false });
}
