import {
  PlaneGeometry, MeshStandardMaterial, Mesh, DataTexture, RGBAFormat, NearestFilter,
  ClampToEdgeWrapping, SRGBColorSpace, Color,
} from 'three';

// A flat ground with mowing stripes. Stripes are a tiny 1-px-per-stripe texture with
// nearest filtering, so edges stay sharp at any zoom and it costs almost nothing.
// x0..x1 / z0..z1 in yards; stripes run across x every `stripe` yards.
export function createGround({ x0, x1, z0, z1, stripe, colorA, colorB, outside }) {
  const meshes = [];

  const outer = new Mesh(new PlaneGeometry(400, 400), new MeshStandardMaterial({ color: outside, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.01;
  outer.receiveShadow = true;
  meshes.push(outer);

  const count = Math.round((x1 - x0) / stripe);
  const data = new Uint8Array(count * 4);
  const a = new Color(colorA), b = new Color(colorB);
  for (let i = 0; i < count; i++) {
    const hex = (i % 2 ? b : a).getHex(); // sRGB bytes (Color stores linear values)
    data.set([hex >> 16, (hex >> 8) & 255, hex & 255, 255], i * 4);
  }
  const tex = new DataTexture(data, count, 1, RGBAFormat);
  tex.magFilter = tex.minFilter = NearestFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;

  const geo = new PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const field = new Mesh(geo, new MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  field.receiveShadow = true;
  meshes.push(field);

  return meshes;
}
