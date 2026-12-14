// Coverage grid: a fine grid over the work area that records which paint colour
// landed in each cell. Targets (lines, letters) are rasterised into the same grid,
// which gives task progress and neatness without touching the GPU.
// res = cells per yard (16 = 2.25 inch cells).

export function createCoverage({ x0, z0, x1, z1, res = 16 }) {
  const w = Math.ceil((x1 - x0) * res), h = Math.ceil((z1 - z0) * res);
  const paint = new Uint8Array(w * h);      // 0 = bare, else colour index + 1
  const free = new Uint8Array(w * h);       // 1 = last painted by touch-up spray (never lowers neatness)
  const target = new Uint16Array(w * h);    // 0 = none, else target index + 1
  const targets = [];                       // { id, color, cells }
  const colorIndex = new Map();
  const colorId = (c) => { if (!colorIndex.has(c)) colorIndex.set(c, colorIndex.size + 1); return colorIndex.get(c); };

  const half = 0.5 / res; // a cell the paint touches counts as painted
  const cx = (x) => Math.floor((x - x0) * res), cz = (z) => Math.floor((z - z0) * res);
  const centre = (i, j) => [x0 + (i + 0.5) / res, z0 + (j + 0.5) / res];

  // Visit every cell whose centre is inside the capsule a-b with radius r.
  function capsule(ax, az, bx, bz, r, fn) {
    const i0 = Math.max(0, cx(Math.min(ax, bx) - r)), i1 = Math.min(w - 1, cx(Math.max(ax, bx) + r));
    const j0 = Math.max(0, cz(Math.min(az, bz) - r)), j1 = Math.min(h - 1, cz(Math.max(az, bz) + r));
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz, r2 = r * r;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const [px, pz] = centre(i, j);
        let t = len2 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = px - (ax + t * dx), ez = pz - (az + t * dz);
        if (ex * ex + ez * ez <= r2) fn(j * w + i);
      }
    }
  }

  function stampStroke(s, clip) {
    const v = colorId(s.color), r = s.width / 2 + half, p = s.points, m = s.clip, f = s.tool === 'spray' ? 1 : 0;
    const set = (k) => { if ((!m || m[k]) && (!clip || clip(k))) { paint[k] = v; free[k] = f; } };
    if (p.length === 2) capsule(p[0], p[1], p[0], p[1], r, set);
    for (let n = 2; n < p.length; n += 2) capsule(p[n - 2], p[n - 1], p[n], p[n + 1], r, set);
  }

  function bbox(s) {
    const r = s.width / 2, p = s.points;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let n = 0; n < p.length; n += 2) { a = Math.min(a, p[n]); c = Math.max(c, p[n]); b = Math.min(b, p[n + 1]); d = Math.max(d, p[n + 1]); }
    return [cx(a - r), cz(b - r), cx(c + r), cz(d + r)];
  }

  // Visit every cell whose centre is inside the polygons (even-odd, so holes work).
  // Scanline: per row, find where the edges cross the row's centre and fill between pairs.
  function raster(polygons, fn) {
    let b = Infinity, d = -Infinity;
    for (const poly of polygons) for (const p of poly) { b = Math.min(b, p[1]); d = Math.max(d, p[1]); }
    const xs = [];
    for (let j = Math.max(0, cz(b)); j <= Math.min(h - 1, cz(d)); j++) {
      const z = z0 + (j + 0.5) / res;
      xs.length = 0;
      for (const poly of polygons) {
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
          const [xi, zi] = poly[i], [xk, zk] = poly[k];
          if ((zi > z) !== (zk > z)) xs.push(xi + ((z - zi) * (xk - xi)) / (zk - zi));
        }
      }
      xs.sort((p, q) => p - q);
      for (let n = 0; n + 1 < xs.length; n += 2) {
        // cells whose centre x is in [xs[n], xs[n+1])
        const i0 = Math.max(0, Math.ceil((xs[n] - x0) * res - 0.5)), i1 = Math.min(w - 1, Math.ceil((xs[n + 1] - x0) * res - 0.5) - 1);
        for (let i = i0; i <= i1; i++) fn(j * w + i);
      }
    }
  }

  return {
    size: [w, h],
    // Add a target from polygons (outer contours and holes, world x,z pairs).
    addTarget(id, color, polygons) {
      const index = targets.length + 1, cells = [];
      raster(polygons, (k) => { target[k] = index; cells.push(k); });
      targets.push({ id, color, cells });
    },
    // Move a target to new polygons (a stencil laid somewhere else).
    replaceTarget(id, polygons) {
      const t = targets.find((k) => k.id === id);
      if (!t) return;
      const index = targets.indexOf(t) + 1;
      for (const k of t.cells) if (target[k] === index) target[k] = 0;
      t.cells = [];
      raster(polygons, (k) => { target[k] = index; t.cells.push(k); });
    },
    // A cell mask (1 = inside) for polygons: used to clip stencil paint.
    mask(polygons) {
      const m = new Uint8Array(w * h);
      raster(polygons, (k) => { m[k] = 1; });
      return m;
    },
    addRectTarget(id, color, x0r, z0r, x1r, z1r) {
      this.addTarget(id, color, [[[x0r, z0r], [x1r, z0r], [x1r, z1r], [x0r, z1r]]]);
    },
    stamp: stampStroke,
    // Stamp just the newest segment of a stroke that is still being painted.
    stampTail(s) {
      const v = colorId(s.color), r = s.width / 2 + half, p = s.points, n = p.length, m = s.clip, f = s.tool === 'spray' ? 1 : 0;
      const set = (k) => { if (!m || m[k]) { paint[k] = v; free[k] = f; } };
      if (n === 2) capsule(p[0], p[1], p[0], p[1], r, set);
      else if (n > 2) capsule(p[n - 4], p[n - 3], p[n - 2], p[n - 1], r, set);
    },
    // Rebuild the area a removed stroke covered from the strokes that remain.
    unstamp(removed, remaining) {
      const [i0, j0, i1, j1] = bbox(removed);
      const inBox = (k) => { const i = k % w, j = (k / w) | 0; return i >= i0 && i <= i1 && j >= j0 && j <= j1; };
      for (let j = Math.max(0, j0); j <= Math.min(h - 1, j1); j++) {
        paint.fill(0, j * w + Math.max(0, i0), j * w + Math.min(w - 1, i1) + 1);
        free.fill(0, j * w + Math.max(0, i0), j * w + Math.min(w - 1, i1) + 1);
      }
      for (const s of remaining) {
        const [a, b, c, d] = bbox(s);
        if (c < i0 || a > i1 || d < j0 || b > j1) continue;
        stampStroke(s, inBox);
      }
    },
    // Share of a target's cells painted in its colour (0..1).
    progress(id) {
      const t = targets.find((k) => k.id === id);
      if (!t || !t.cells.length) return 0;
      const v = colorIndex.get(t.color);
      let n = 0;
      for (const k of t.cells) if (paint[k] === v) n++;
      return n / t.cells.length;
    },
    // Share of painted cells that landed on a target or within `slack` cells of one (0..1, 1 = perfectly neat).
    neatness(slack = 1) {
      let painted = 0, stray = 0;
      for (let k = 0; k < paint.length; k++) {
        if (!paint[k] || free[k]) continue; // touch-up spray never lowers neatness
        painted++;
        if (!near(k, slack)) stray++;
      }
      return painted ? 1 - stray / painted : 1;
    },
  };

  function near(k, s) {
    const i = k % w, j = (k / w) | 0;
    for (let dj = -s; dj <= s; dj++) for (let di = -s; di <= s; di++) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < w && jj < h && target[jj * w + ii]) return true;
    }
    return false;
  }
}
