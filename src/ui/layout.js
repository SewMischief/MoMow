// Movable controls. Each control is one record: anchor corner, x and y offset as a
// share of the safe area, and size (little or big). Controls move with CSS transforms
// only, so arranging never triggers page layout or touches the 3D view.
// Saved as one versioned JSON entry per screen size (phone or tablet).
const VERSION = 1;
const KEY = 'momow.layout';
export const SIZES = { little: 1, big: 1.4 };

export function screenClass() {
  return Math.min(window.innerWidth, window.innerHeight) < 600 ? 'phone' : 'tablet';
}

export function loadLayout(defaults, storage = window.localStorage) {
  const out = structuredClone(defaults);
  try {
    const saved = JSON.parse(storage.getItem(`${KEY}.${screenClass()}`));
    if (!saved || saved.v !== VERSION || typeof saved.controls !== 'object') return out;
    for (const [id, rec] of Object.entries(saved.controls)) {
      if (out[id] && valid(rec)) out[id] = { ...out[id], ...rec };
    }
  } catch { /* broken save: use defaults */ }
  return out;
}

export function saveLayout(layout, storage = window.localStorage) {
  const controls = {};
  for (const [id, r] of Object.entries(layout)) controls[id] = { anchor: r.anchor, x: r.x, y: r.y, size: r.size };
  storage.setItem(`${KEY}.${screenClass()}`, JSON.stringify({ v: VERSION, controls }));
}

export function resetLayout(storage = window.localStorage) {
  storage.removeItem(`${KEY}.${screenClass()}`);
}

function valid(r) {
  return ['tl', 'tr', 'bl', 'br', 'tc', 'bc'].includes(r.anchor) && isFinite(r.x) && isFinite(r.y)
    && r.x >= 0 && r.x <= 1 && r.y >= 0 && r.y <= 1 && r.size in SIZES;
}

// Pixel position of a control's top-left corner inside a safe area of w x h,
// for a control of cw x ch (already scaled).
export function place(rec, w, h, cw, ch) {
  const right = rec.anchor[1] === 'r', bottom = rec.anchor[0] === 'b', centre = rec.anchor[1] === 'c';
  const x = centre ? (w - cw) / 2 + rec.x * w : right ? w - cw - rec.x * w : rec.x * w;
  const y = bottom ? h - ch - rec.y * h : rec.y * h;
  return [Math.max(0, Math.min(w - cw, x)), Math.max(0, Math.min(h - ch, y))];
}

// Inverse of place: record offsets for a control dropped at pixel (x, y), snapped to a 2% grid.
export function fromPixels(rec, x, y, w, h, cw, ch) {
  const snap = (v) => Math.round(v * 50) / 50;
  const cx = x + cw / 2, cy = y + ch / 2;
  const right = cx > w / 2, bottom = cy > h / 2;
  return {
    ...rec,
    anchor: (bottom ? 'b' : 't') + (right ? 'r' : 'l'),
    x: Math.max(0, Math.min(1, snap(right ? (w - cw - x) / w : x / w))),
    y: Math.max(0, Math.min(1, snap(bottom ? (h - ch - y) / h : y / h))),
  };
}
