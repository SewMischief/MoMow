import {
  PlaneGeometry, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Mesh, DataTexture,
  RGBAFormat, RepeatWrapping, SRGBColorSpace, Color, LinearMipmapLinearFilter,
} from 'three';

// Flat ground with sharp-edged mowing stripes (vertex colours) and a small tiled
// speckle texture for grass grain. Costs one draw call and a 128 px texture.
// x0..x1 / z0..z1 in yards; stripes run across the field every `stripe` yards.
const TILE = 1; // yards per speckle tile (fine grain up close)

export function createGround({ x0, x1, z0, z1, stripe, colorA, colorB, outside, seed = 1 }) {
  const detail = speckle(128, seed);

  const outer = new Mesh(new PlaneGeometry(400, 400), new MeshStandardMaterial({ color: outside, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.01;
  outer.receiveShadow = true;

  const pos = [], col = [], uv = [];
  const a = new Color(colorA), b = new Color(colorB);
  let i = 0;
  for (let x = x0; x < x1 - 1e-6; x += stripe, i++) {
    const xe = Math.min(x + stripe, x1), c = i % 2 ? b : a;
    const quad = [[x, z0], [x, z1], [xe, z1], [x, z0], [xe, z1], [xe, z0]];
    for (const [px, pz] of quad) { pos.push(px, 0, pz); col.push(c.r, c.g, c.b); uv.push(px / TILE, pz / TILE); }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const field = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.95 }));
  field.receiveShadow = true;
  outer.renderOrder = field.renderOrder = -3; // ground first, then markings, then paint

  return [outer, field];
}

// Grey speckle around 1.0 so it only adds grain on top of the stripe colours.
function speckle(size, seed) {
  const data = new Uint8Array(size * size * 4);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < size * size; i++) {
    const v = 235 + Math.floor(rnd() * 20) - (rnd() < 0.08 ? 25 : 0);
    data.set([v, v, v, 255], i * 4);
  }
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
