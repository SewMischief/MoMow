import { DataTexture, RGBAFormat, NearestFilter, ClampToEdgeWrapping } from 'three';

// Which way the grass leans, per small patch of ground (the "lean texture").
// R,G = lean direction (x, z) mapped 0..255; B = 255 when cut, 0 when shaggy.
// The ground shader compares the lean with the view direction, so mowing stripes
// look light or dark depending on where you look from, like real ones.
// The mower writes into it; a separate "mowed" mask measures the Mow task.
export function createLean({ x0, z0, x1, z1, res = 4 }) {
  const w = Math.ceil((x1 - x0) * res), h = Math.ceil((z1 - z0) * res);
  const data = new Uint8Array(w * h * 4);
  const mowed = new Uint8Array(w * h);
  const texture = new DataTexture(data, w, h, RGBAFormat);
  texture.magFilter = texture.minFilter = NearestFilter; // crisp stripe edges
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  let dirty = false, region = null, regionCells = 1, regionDone = 0;

  const enc = (v) => Math.round((v + 1) * 127.5);
  const set = (k, lx, lz) => {
    const o = k * 4;
    data[o] = enc(lx); data[o + 1] = enc(lz); data[o + 2] = 255; data[o + 3] = 255;
  };

  return {
    texture, size: [w, h],
    // Shader uniforms: where the texture sits on the ground, in yards.
    origin: [x0, z0], span: [x1 - x0, z1 - z0],
    // Shaggy and even: no lean, not cut.
    shaggy() { for (let k = 0; k < w * h; k++) { const o = k * 4; data[o] = data[o + 1] = 128; data[o + 2] = 0; data[o + 3] = 255; } dirty = true; },
    // Freshly cut in bands `band` yards wide along x, each mowed across the field (+z, -z, ...).
    striped(band = 5) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = x0 + (i + 0.5) / res, s = Math.floor(x / band) % 2 ? 1 : -1;
        set(j * w + i, 0, s);
      }
      dirty = true;
    },
    // The area the Mow task must cover; resets its count.
    setRegion(r) {
      region = r; mowed.fill(0); regionDone = 0;
      regionCells = Math.max(1, Math.round((r.x1 - r.x0) * res) * Math.round((r.z1 - r.z0) * res));
    },
    // Mow a pass from (ax, az) to (bx, bz), `width` yards wide: grass leans the way the mower went.
    mow(ax, az, bx, bz, width) {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-6) return;
      const lx = (bx - ax) / len, lz = (bz - az) / len, r = width / 2;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) * res)), i1 = Math.min(w - 1, Math.floor((Math.max(ax, bx) + r - x0) * res));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) * res)), j1 = Math.min(h - 1, Math.floor((Math.max(az, bz) + r - z0) * res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) / res - ax, pz = z0 + (j + 0.5) / res - az;
        const t = Math.min(len, Math.max(0, px * lx + pz * lz));
        const ex = px - t * lx, ez = pz - t * lz;
        if (ex * ex + ez * ez > r * r) continue;
        const k = j * w + i;
        set(k, lx, lz);
        if (region && !mowed[k]) {
          const x = px + ax, z = pz + az;
          if (x >= region.x0 && x <= region.x1 && z >= region.z0 && z <= region.z1) { mowed[k] = 1; regionDone++; }
        }
      }
      dirty = true;
    },
    progress: () => Math.min(1, regionDone / regionCells),
    // Upload changes (call once per frame; cheap when nothing changed).
    flush() { if (dirty) { texture.needsUpdate = true; dirty = false; } },
    // Run-length encoded copy for the save file.
    snapshot() {
      const runs = [], mow = [];
      let last = -1, n = 0;
      for (let k = 0; k < w * h; k++) {
        const v = (data[k * 4] << 16) | (data[k * 4 + 1] << 8) | data[k * 4 + 2];
        if (v === last) n++; else { if (n) runs.push(n, last); last = v; n = 1; }
      }
      runs.push(n, last);
      last = -1; n = 0;
      for (let k = 0; k < w * h; k++) { if (mowed[k] === last) n++; else { if (n) mow.push(n, last); last = mowed[k]; n = 1; } }
      mow.push(n, last);
      return { size: [w, h], runs, mow, region, regionDone };
    },
    restore(snap) {
      if (!snap || snap.size[0] !== w || snap.size[1] !== h) return false;
      let k = 0;
      for (let i = 0; i < snap.runs.length; i += 2) for (let c = 0; c < snap.runs[i]; c++, k++) {
        const v = snap.runs[i + 1], o = k * 4;
        data[o] = v >> 16; data[o + 1] = (v >> 8) & 255; data[o + 2] = v & 255; data[o + 3] = 255;
      }
      k = 0;
      for (let i = 0; i < snap.mow.length; i += 2) for (let c = 0; c < snap.mow[i]; c++, k++) mowed[k] = snap.mow[i + 1];
      if (snap.region) { region = snap.region; regionCells = Math.max(1, Math.round((region.x1 - region.x0) * res) * Math.round((region.z1 - region.z0) * res)); }
      regionDone = snap.regionDone || 0;
      dirty = true;
      return true;
    },
    leanAt(x, z) {
      const i = Math.floor((x - x0) * res), j = Math.floor((z - z0) * res), o = (j * w + i) * 4;
      return [data[o] / 127.5 - 1, data[o + 1] / 127.5 - 1, data[o + 2] > 0];
    },
  };
}
