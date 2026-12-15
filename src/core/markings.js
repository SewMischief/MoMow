import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, ShapeUtils, Color, Vector2 } from 'three';
import { GLYPHS } from '../library/fonts/nunito.js';
import { PAINTS, PALETTE } from '../library/palette.js';

// Draws field markings as flat vector triangles laid on the ground, so they stay
// sharp at any zoom. Marks are grouped into one mesh per colour (few draw calls).
// `guides` is a Set of mark ids that are not painted yet: they show as dashed outlines.
const LIFT = 0.004;
const DASH = 0.35, GAP = 0.3, GUIDE_W = 0.07;

export function buildMarkings(marks, guides = new Set()) {
  const batches = new Map(); // colour -> [x,y,z,...]
  const batch = (c) => { if (!batches.has(c)) batches.set(c, []); return batches.get(c); };

  for (const mk of marks) {
    const guide = guides.has(mk.id);
    if (mk.kind === 'rect') {
      const poly = [[mk.x0, mk.z0], [mk.x1, mk.z0], [mk.x1, mk.z1], [mk.x0, mk.z1]];
      if (!guide) fill(batch(mk.color), [poly]);
      else if (Math.min(Math.abs(mk.x1 - mk.x0), Math.abs(mk.z1 - mk.z0)) < 0.5) dashed(batch('guide'), centreLine(mk), false);
      else dashed(batch('guide'), poly, true);
    } else if (mk.kind === 'text') {
      for (const contours of textContours(mk)) {
        if (guide) { for (const c of contours) dashed(batch('guide'), c, true); fill(batch('guideFill'), contours); }
        else {
          if (mk.outline) for (const c of contours) stroke(batch(mk.outline), c, mk.outlineW);
          fill(batch(mk.color), contours, 0.002);
        }
      }
    }
  }

  const meshes = [];
  for (const [key, pos] of batches) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const mesh = new Mesh(geo, material(key));
    mesh.renderOrder = -2;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

function material(key) {
  const opts = { roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  if (key === 'guide') return new MeshStandardMaterial({ ...opts, color: PALETTE.chalk, transparent: true, opacity: 0.6, depthWrite: false });
  if (key === 'guideFill') return new MeshStandardMaterial({ ...opts, color: '#ffffff', transparent: true, opacity: 0.13, depthWrite: false });
  return new MeshStandardMaterial({ ...opts, color: new Color(PAINTS[key] || key) });
}

// A mark's paint target: its colour and its polygons (outer contours and holes) in world x,z.
export function markPolygons(mk, glyphSet) {
  if (mk.kind === 'rect') return { color: mk.color, polygons: [[[mk.x0, mk.z0], [mk.x1, mk.z0], [mk.x1, mk.z1], [mk.x0, mk.z1]]] };
  return { color: mk.color, polygons: textContours(mk, glyphSet).flat() };
}

// Lays out a text mark's glyphs and returns, per glyph, its contours in world x,z.
// glyphSet: any font from src/library/fonts (default: the field font).
export function textContours(mk, glyphSet = GLYPHS) {
  const glyphs = [...mk.text].map((ch) => glyphSet[ch]);
  const total = glyphs.reduce((s, g) => s + g.w, 0) + mk.gap / mk.h * (glyphs.length - 1);
  const dx = Math.cos(mk.rot), dz = Math.sin(mk.rot); // reading direction
  const ux = dz, uz = -dx;                              // letter "up" direction
  const out = [];
  let pen = -total / 2;
  for (const g of glyphs) {
    out.push(g.c.map((c) => {
      const pts = [];
      for (let i = 0; i < c.length; i += 2) {
        const u = (pen + c[i]) * mk.h, v = (c[i + 1] - 0.5) * mk.h;
        pts.push([mk.x + u * dx + v * ux, mk.z + u * dz + v * uz]);
      }
      return pts;
    }));
    pen += g.w + mk.gap / mk.h;
  }
  return out;
}

// Flat triangles (x, y, z list) for polygons with holes, at height y above the paint lift.
export const fillPolygons = (contours, y = 0) => { const out = []; fill(out, contours, y); return out; };

// Fills polygons: a contour inside an odd number of others is a hole of its tightest parent.
function fill(out, contours, y = 0) {
  const depth = contours.map((c) => contours.filter((o) => o !== c && inside(c[0], o)).length);
  const groups = new Map();
  contours.forEach((c, i) => { if (depth[i] % 2 === 0) groups.set(c, []); });
  contours.forEach((c, i) => {
    if (depth[i] % 2 === 0) return;
    const parent = contours.find((o, j) => depth[j] === depth[i] - 1 && inside(c[0], o));
    if (parent) groups.get(parent).push(c);
  });
  const v2 = (c) => c.map(([x, z]) => new Vector2(x, z));
  for (const [o, h] of groups) {
    const outer = v2(o), holes = h.map(v2);
    const tris = ShapeUtils.triangulateShape(outer, holes); // may drop duplicate end points
    const all = [outer, ...holes].flat();
    for (const t of tris) {
      // keep triangles facing up regardless of source winding
      const [a, b, c] = t.map((i) => all[i]);
      const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
      for (const p of up ? [a, b, c] : [a, c, b]) out.push(p.x, LIFT + y, p.y);
    }
  }
}

function inside([x, z], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

// A solid band along a closed contour (letter outlines). Segments overlap at the corners.
function stroke(out, c, w) {
  for (let i = 0; i < c.length; i++) segment(out, c[i], c[(i + 1) % c.length], w, w / 2);
}

// A dashed band along a contour (guides). Dash phase carries across segments.
function dashed(out, c, closed) {
  let phase = 0;
  const n = closed ? c.length : c.length - 1;
  for (let i = 0; i < n; i++) {
    const a = c[i], b = c[(i + 1) % c.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let s = 0;
    while (s < len) {
      const inDash = phase < DASH;
      const step = Math.min(len - s, inDash ? DASH - phase : DASH + GAP - phase);
      if (inDash && step > 0.001) {
        const t0 = s / len, t1 = (s + step) / len;
        segment(out, lerp(a, b, t0), lerp(a, b, t1), GUIDE_W, 0);
      }
      s += step; phase = (phase + step) % (DASH + GAP);
    }
  }
}

// Centre lines of the thin marks among `ids` (for guide assist): [[ax, az, bx, bz], ...].
export function guideSegments(marks, ids) {
  const out = [];
  for (const mk of marks) {
    if (mk.kind !== 'rect' || !ids.includes(mk.id)) continue;
    if (Math.min(Math.abs(mk.x1 - mk.x0), Math.abs(mk.z1 - mk.z0)) >= 0.5) continue;
    out.push(centreLine(mk).flat());
  }
  return out;
}

// Thin rects (lines, hashes) get one dashed centre line as their guide.
function centreLine({ x0, z0, x1, z1 }) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return Math.abs(x1 - x0) < Math.abs(z1 - z0) ? [[cx, z0], [cx, z1]] : [[x0, cz], [x1, cz]];
}

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function segment(out, a, b, w, extend) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len;
  const nx = -tz * w / 2, nz = tx * w / 2;
  const ax = a[0] - tx * extend, az = a[1] - tz * extend, bx = b[0] + tx * extend, bz = b[1] + tz * extend;
  const p = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
  const up = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) < 0;
  const order = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const i of order) out.push(p[i][0], LIFT, p[i][1]);
}
