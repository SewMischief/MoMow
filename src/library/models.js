import {
  Group, Mesh, MeshStandardMaterial, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry,
  InstancedMesh, Object3D, Color,
} from 'three';

// Shared low-poly models built from simple shapes (no model files to download).
// Every arena can reuse these. Materials and geometries are cached and shared.
const mats = new Map();
export function mat(color, rough = 0.75, metal = 0) {
  const k = `${color}|${rough}|${metal}`;
  if (!mats.has(k)) mats.set(k, new MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return mats.get(k);
}
const geos = new Map();
const geo = (k, make) => { if (!geos.has(k)) geos.set(k, make()); return geos.get(k); };
const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new BoxGeometry(w, h, d));
const cyl = (rt, rb, h, s = 12) => geo(`c${rt},${rb},${h},${s}`, () => new CylinderGeometry(rt, rb, h, s));
const sph = (r, a = 14, b = 10, ...rest) => geo(`s${r},${a},${b},${rest}`, () => new SphereGeometry(r, a, b, ...rest));

function part(g, material, parent, pos = [0, 0, 0], rot = [0, 0, 0], shadow = true) {
  const m = new Mesh(g, material);
  m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const LOOK = {
  vest: '#ff8a1f', shirt: '#e9e2cf', pants: '#4a5a78', skin: '#e8b48c', cap: '#c8402e',
  machine: '#e2b43a', metal: '#9aa3ad', tank: '#f4f1ea', tire: '#2a2a33', shoe: '#33333d',
  post: '#f2c230', pad: '#e8eef7', cone: '#ff7b2e',
};

// The groundskeeper. Faces -z. Returns { group, legs, arms } so tools can animate them.
export function painter(look = LOOK) {
  const P = new Group();
  const legs = [-1, 1].map((side) => {
    const L = new Group(); L.position.set(side * 0.13, 0.92, 0); P.add(L);
    part(cyl(0.095, 0.08, 0.86), mat(look.pants), L, [0, -0.43, 0]);
    part(box(0.17, 0.1, 0.3), mat(look.shoe), L, [0, -0.88, -0.06]);
    return L;
  });
  part(cyl(0.2, 0.18, 0.62, 14), mat(look.shirt), P, [0, 1.22, 0]);
  part(cyl(0.225, 0.205, 0.5, 14), mat(look.vest), P, [0, 1.25, 0]);
  for (const y of [1.15, 1.35]) part(cyl(0.228, 0.228, 0.05, 14), mat('#e8eef7'), P, [0, y, 0], [0, 0, 0], false);
  part(sph(0.16, 16, 12), mat(look.skin), P, [0, 1.72, 0]);
  part(sph(0.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(look.cap), P, [0, 1.75, 0]);
  part(box(0.24, 0.03, 0.18), mat(look.cap), P, [0, 1.76, -0.2]);
  const arms = [-1, 1].map((side) => {
    const A = new Group(); A.position.set(side * 0.25, 1.46, 0); A.rotation.set(0.95, 0, side * 0.12); P.add(A);
    part(cyl(0.065, 0.055, 0.62, 10), mat(look.shirt), A, [0, -0.31, 0]);
    part(sph(0.06, 10, 8), mat(look.skin), A, [0, -0.64, 0]);
    return A;
  });
  return { group: P, legs, arms };
}

// Line striper. Faces -z, nozzle at z = -0.35 (the paint point).
export function striper(paint = '#c8402e', look = LOOK) {
  const G = new Group();
  const frame = mat(look.machine), metal = mat(look.metal, 0.4, 0.6), tire = mat(look.tire);
  part(box(0.5, 0.08, 0.95), frame, G, [0, 0.3, 0.25]);
  for (const [x, z] of [[-0.29, 0.62], [0.29, 0.62], [-0.29, -0.1], [0.29, -0.1]]) {
    part(cyl(0.15, 0.15, 0.07, 16), tire, G, [x, 0.15, z], [0, 0, Math.PI / 2]);
    part(cyl(0.07, 0.07, 0.08, 10), metal, G, [x, 0.15, z], [0, 0, Math.PI / 2]);
  }
  part(cyl(0.17, 0.17, 0.42, 16), mat(look.tank), G, [0, 0.56, 0.35]);
  part(cyl(0.1, 0.12, 0.06), frame, G, [0, 0.8, 0.35]);
  part(cyl(0.06, 0.06, 0.28), mat(paint), G, [0, 0.5, -0.12]);
  part(box(0.22, 0.16, 0.16), frame, G, [0, 0.2, -0.3]);
  part(cyl(0.025, 0.025, 0.12, 8), metal, G, [0, 0.12, -0.35]);
  const hb = new Group(); hb.position.set(0, 0.34, 0.7); hb.rotation.x = 0.55; G.add(hb);
  for (const x of [-0.2, 0.2]) part(cyl(0.022, 0.022, 0.78, 8), metal, hb, [x, 0.39, 0]);
  part(cyl(0.022, 0.022, 0.48, 8), metal, hb, [0, 0.78, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.22, 0.22]) part(cyl(0.035, 0.035, 0.12, 8), tire, hb, [x, 0.78, 0], [0, 0, Math.PI / 2]);
  return G;
}

// Wide walk-behind mower (like a commercial 50-inch deck). Faces -z; deck centre at z = -0.35.
export const MOWER_WIDTH = 1.4;
export function mower(look = LOOK) {
  const G = new Group();
  const body = mat('#3f8a4a'), metal = mat(look.metal, 0.4, 0.6), tire = mat(look.tire), dark = mat('#2b2f36');
  part(box(MOWER_WIDTH, 0.16, 0.9), body, G, [0, 0.2, -0.35]);
  part(box(MOWER_WIDTH - 0.1, 0.05, 0.8), dark, G, [0, 0.1, -0.35]);
  part(box(0.55, 0.3, 0.5), dark, G, [0, 0.42, 0.25]);
  part(box(0.5, 0.06, 0.45), body, G, [0, 0.6, 0.25]);
  for (const [x, z, r] of [[-0.62, -0.75, 0.09], [0.62, -0.75, 0.09], [-0.36, 0.35, 0.2], [0.36, 0.35, 0.2]]) {
    part(cyl(r, r, 0.09, 14), tire, G, [x, r, z], [0, 0, Math.PI / 2]);
  }
  const hb = new Group(); hb.position.set(0, 0.45, 0.45); hb.rotation.x = 0.6; G.add(hb);
  for (const x of [-0.24, 0.24]) part(cyl(0.025, 0.025, 0.8, 8), metal, hb, [x, 0.4, 0]);
  part(cyl(0.025, 0.025, 0.56, 8), metal, hb, [0, 0.8, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.26, 0.26]) part(cyl(0.038, 0.038, 0.13, 8), tire, hb, [x, 0.8, 0], [0, 0, Math.PI / 2]);
  return G;
}

// Single-post "slingshot" goal post. Sits on x = 0 (the end line), base behind it on +x.
export function goalPost({ crossbarHeight, uprightsApart, uprightAbove, offset }, look = LOOK) {
  const G = new Group(), m = mat(look.post, 0.55);
  const r = 0.12;
  part(cyl(r, r, crossbarHeight + 0.2, 14), m, G, [offset, (crossbarHeight + 0.2) / 2, 0]);
  part(cyl(0.18, 0.18, 2, 12), mat(look.pad), G, [offset, 1, 0]);
  part(cyl(0.1, 0.1, offset, 12), m, G, [offset / 2, crossbarHeight + 0.2, 0], [0, 0, Math.PI / 2]);
  part(cyl(0.1, 0.1, 0.25, 12), m, G, [0, crossbarHeight + 0.1, 0]);
  part(cyl(0.09, 0.09, uprightsApart, 12), m, G, [0, crossbarHeight, 0], [Math.PI / 2, 0, 0]);
  for (const z of [-uprightsApart / 2, uprightsApart / 2]) part(cyl(0.07, 0.07, uprightAbove, 12), m, G, [0, crossbarHeight + uprightAbove / 2, z]);
  return G;
}

export function cone(look = LOOK) {
  const G = new Group();
  part(cyl(0.02, 0.17, 0.42, 12), mat(look.cone), G, [0, 0.21, 0]);
  part(box(0.38, 0.03, 0.38), mat(look.cone), G, [0, 0.015, 0]);
  return G;
}

export function pylon(look = LOOK) {
  const G = new Group();
  part(box(0.15, 0.6, 0.15), mat(look.cone), G, [0, 0.3, 0]);
  return G;
}

// Hand spray can (white body, red cap). Held by the painter for spray and stencils.
export function sprayCan() {
  const G = new Group();
  part(cyl(0.05, 0.05, 0.2, 10), mat('#eef0f3', 0.5, 0.3), G, [0, 0, 0]);
  part(cyl(0.035, 0.05, 0.05, 10), mat('#c8402e'), G, [0, 0.12, 0]);
  return G;
}

export function paintCan(color) {
  const G = new Group();
  part(cyl(0.1, 0.1, 0.32, 12), mat(color), G, [0, 0.16, 0]);
  return G;
}

// Tiered stands with instanced seats (2 draw calls per side).
// Runs along x from x0 to x1, starts at distance d0 from z = 0 on side s (+1 or -1).
export function stands({ x0, x1, d0, side, rows = 10, colors, rng }) {
  const G = new Group();
  const len = x1 - x0, cx = (x0 + x1) / 2;
  part(box(len, 1.3, 0.4), mat('#2c3e63'), G, [cx, 0.65, side * d0]);
  const tier = new InstancedMesh(box(len, 0.75, 1.1), mat('#9a9fb5', 0.9), rows);
  const seatsPerRow = Math.floor(len / 1.15);
  const seats = new InstancedMesh(box(0.7, 0.45, 0.5), mat('#ffffff', 0.8), rows * seatsPerRow);
  const o = new Object3D(), c = new Color();
  let n = 0;
  for (let r = 0; r < rows; r++) {
    const z = side * (d0 + 1.5 + r * 1.1), y = 1.3 + r * 0.75;
    o.position.set(cx, y - 0.375, z); o.updateMatrix(); tier.setMatrixAt(r, o.matrix);
    tier.setColorAt(r, c.set(r % 2 ? '#8b90a8' : '#a2a7bd'));
    for (let i = 0; i < seatsPerRow; i++) {
      if (rng() < 0.25) continue;
      o.position.set(x0 + 0.6 + i * 1.15 + rng() * 0.3, y + 0.2, z); o.updateMatrix();
      seats.setMatrixAt(n, o.matrix); seats.setColorAt(n, c.set(colors[Math.floor(rng() * colors.length)])); n++;
    }
  }
  seats.count = n;
  tier.receiveShadow = seats.receiveShadow = true;
  G.add(tier, seats);
  return G;
}

// Small seeded random generator so scenes look the same every load.
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
