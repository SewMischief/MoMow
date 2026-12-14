import { BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial, Color, EqualStencilFunc } from 'three';

// Paint lives as flat vector triangles on the ground (one mesh, one draw call), so it
// stays sharp at any zoom. Strokes are appended in order and drawn in that order
// (later paint covers earlier paint). Undo drops the newest stroke's triangles.
const LIFT = 0.006;
const CAP_SEGS = 10;        // triangles in each round joint
const MIN_STEP = 0.04;      // yards between stored points
const START_VERTS = 60000;

// stencilRef: draw only where a stencil mask wrote this value (stencil tool paint).
export function createPaintLayer(palette, { stencilRef = 0, renderOrder = -1, startVerts = START_VERTS } = {}) {
  let cap = startVerts;
  let pos = new Float32Array(cap * 3), col = new Float32Array(cap * 3);
  let count = 0;
  const geo = new BufferGeometry();
  const setAttrs = () => {
    geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(35048)); // DynamicDrawUsage
    geo.setAttribute('color', new BufferAttribute(col, 3).setUsage(35048));
    geo.setAttribute('normal', new BufferAttribute(normals(cap), 3));
  };
  setAttrs();
  geo.setDrawRange(0, 0);

  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, depthTest: false, depthWrite: false });
  if (stencilRef) Object.assign(mat, { stencilWrite: true, stencilRef, stencilFunc: EqualStencilFunc });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = renderOrder; // after the ground and markings, before everything else
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const colors = Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, new Color(v)]));
  const strokes = [];
  let current = null;
  let dirtyFrom = Infinity;

  function grow(extra) {
    if (count + extra <= cap) return;
    while (count + extra > cap) cap *= 2;
    const p = new Float32Array(cap * 3), c = new Float32Array(cap * 3);
    p.set(pos); c.set(col); pos = p; col = c;
    setAttrs();
    dirtyFrom = 0;
  }

  function tri(ax, az, bx, bz, cx, cz, c) {
    const i = count * 3;
    // counter-clockwise seen from above
    if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0) { const tx = bx, tz = bz; bx = cx; bz = cz; cx = tx; cz = tz; }
    pos[i] = ax; pos[i + 1] = LIFT; pos[i + 2] = az;
    pos[i + 3] = bx; pos[i + 4] = LIFT; pos[i + 5] = bz;
    pos[i + 6] = cx; pos[i + 7] = LIFT; pos[i + 8] = cz;
    for (let k = 0; k < 9; k += 3) { col[i + k] = c.r; col[i + k + 1] = c.g; col[i + k + 2] = c.b; }
    dirtyFrom = Math.min(dirtyFrom, count);
    count += 3;
  }

  function disc(x, z, r, c) {
    grow(CAP_SEGS * 3);
    for (let s = 0; s < CAP_SEGS; s++) {
      const a0 = (s / CAP_SEGS) * Math.PI * 2, a1 = ((s + 1) / CAP_SEGS) * Math.PI * 2;
      tri(x, z, x + Math.cos(a0) * r, z + Math.sin(a0) * r, x + Math.cos(a1) * r, z + Math.sin(a1) * r, c);
    }
  }

  function band(ax, az, bx, bz, r, c) {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) return;
    const nx = (-(bz - az) / len) * r, nz = ((bx - ax) / len) * r;
    grow(6);
    tri(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, c);
    tri(ax + nx, az + nz, bx - nx, bz - nz, ax - nx, az - nz, c);
  }

  return {
    mesh,
    strokes,
    // Start a stroke. width in yards. tool is stored for undo and scoring.
    begin(color, width, tool = 'line') {
      current = { color, width, tool, points: [], start: count };
      strokes.push(current);
      return current;
    },
    // Add a point; returns true if it was far enough from the last one to be kept.
    add(x, z) {
      if (!current) return false;
      const p = current.points, c = colors[current.color], r = current.width / 2;
      const n = p.length;
      if (n && Math.hypot(x - p[n - 2], z - p[n - 1]) < MIN_STEP) return false;
      if (n) band(p[n - 2], p[n - 1], x, z, r, c);
      disc(x, z, r, c);
      p.push(x, z);
      return true;
    },
    end() { const s = current; current = null; if (s && !s.points.length) strokes.pop(); return s; },
    // Remove the newest stroke. Returns it (so coverage can be rebuilt), or null.
    undo() {
      if (current) this.end();
      const s = strokes.pop();
      if (!s) return null;
      count = s.start;
      dirtyFrom = Math.min(dirtyFrom, count);
      return s;
    },
    // Upload only the changed part of the buffers. Call once per frame.
    flush() {
      if (dirtyFrom === Infinity) return;
      geo.setDrawRange(0, count);
      for (const name of ['position', 'color']) {
        const a = geo.getAttribute(name);
        a.clearUpdateRanges();
        a.addUpdateRange(dirtyFrom * 3, Math.max(0, (count - dirtyFrom) * 3));
        a.needsUpdate = true;
      }
      dirtyFrom = Infinity;
    },
    get vertexCount() { return count; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

function normals(n) {
  const a = new Float32Array(n * 3);
  for (let i = 1; i < a.length; i += 3) a[i] = 1;
  return a;
}
