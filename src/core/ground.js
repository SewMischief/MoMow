import {
  PlaneGeometry, MeshStandardMaterial, Mesh, DataTexture,
  RGBAFormat, RepeatWrapping, SRGBColorSpace, LinearMipmapLinearFilter,
} from 'three';

// Flat ground with a small tiled speckle texture for grass grain. Mowing stripes
// come from the lean texture (see lean.js): the shader shades each patch by how its
// grass leans compared with the view direction, so stripes flip as the camera turns.
// x0..x1 / z0..z1 in yards. Costs one draw call, a 128 px texture, and the lean texture.
const TILE = 1; // yards per speckle tile (fine grain up close)

export function createGround({ x0, x1, z0, z1, color, outside, lean, seed = 1 }) {
  const detail = speckle(128, seed);

  const outer = new Mesh(new PlaneGeometry(400, 400), new MeshStandardMaterial({ color: outside, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.01;
  outer.receiveShadow = true;

  const geo = new PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / TILE, pos.getZ(i) / TILE);
  const mat = new MeshStandardMaterial({ color, map: detail, roughness: 0.95 });
  if (lean) shadeByLean(mat, lean);
  const field = new Mesh(geo, mat);
  field.receiveShadow = true;
  outer.renderOrder = field.renderOrder = -3; // ground first, then markings, then paint

  return [outer, field];
}

// Grass bent away from the viewer looks light, bent toward the viewer looks dark.
// Uncut (shaggy) grass is a touch darker and even.
const STRIPE = '0.14', SHAGGY = 'vec3(0.93, 0.92, 0.86)';
function shadeByLean(mat, lean) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      leanMap: { value: lean.texture }, leanOrigin: { value: lean.origin }, leanSpan: { value: lean.span },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;\nuniform sampler2D leanMap;\nuniform vec2 leanOrigin;\nuniform vec2 leanSpan;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 L = texture2D(leanMap, (vGround - leanOrigin) / leanSpan);
        vec2 view = vGround - cameraPosition.xz;
        float s = dot(L.rg * 2.0 - 1.0, view / max(length(view), 1e-3));
        diffuseColor.rgb *= mix(${SHAGGY}, vec3(1.0 + ${STRIPE} * s), L.b);`);
  };
  mat.customProgramCacheKey = () => 'lean';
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
