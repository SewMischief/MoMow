import { Mesh, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial } from 'three';
import { textContours, fillPolygons } from './markings.js';

// A cardboard stencil lying on the field, with the letters cut out.
// The player can move, resize, rotate it, and switch fonts before painting.
const BOARD_Y = 0.03;
const MIN_SCALE = 0.5, MAX_SCALE = 2;

export function createStencilBoard(stage, { bounds } = {}) {
  const mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ color: '#c99a5b', roughness: 0.95 }));
  mesh.receiveShadow = true;
  mesh.visible = false;
  stage.scene.add(mesh);

  const st = { mark: null, glyphs: null, x: 0, z: 0, scale: 1, turn: 0 };
  let polygons = [], frame = null;

  const placed = () => ({ ...st.mark, x: st.x, z: st.z, h: st.mark.h * st.scale, rot: st.mark.rot + st.turn });

  function rebuild() {
    const mk = placed();
    polygons = textContours(mk, st.glyphs).flat();
    // Board rectangle around the letters, in the text's own directions.
    const dx = Math.cos(mk.rot), dz = Math.sin(mk.rot), ux = dz, uz = -dx;
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const poly of polygons) for (const [x, z] of poly) {
      const u = (x - mk.x) * dx + (z - mk.z) * dz, v = (x - mk.x) * ux + (z - mk.z) * uz;
      a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v);
    }
    const m = 0.2 * mk.h + 0.3;
    a -= m; b += m; c -= m; d += m;
    frame = { x: mk.x, z: mk.z, dx, dz, ux, uz, a, b, c, d };
    const at = (u, v) => [mk.x + u * dx + v * ux, mk.z + u * dz + v * uz];
    const rect = [at(a, c), at(b, c), at(b, d), at(a, d)];
    mesh.geometry.dispose();
    mesh.geometry = new BufferGeometry();
    mesh.geometry.setAttribute('position', new Float32BufferAttribute(fillPolygons([rect, ...polygons], BOARD_Y), 3));
    mesh.geometry.computeVertexNormals();
  }

  return {
    mesh, state: st,
    get polygons() { return polygons; },
    get placed() { return placed(); },
    // Lay the stencil for `mark` at its guide spot.
    show(mark, glyphs) { Object.assign(st, { mark, glyphs, x: mark.x, z: mark.z, scale: 1, turn: 0 }); rebuild(); mesh.visible = true; },
    hide() { mesh.visible = false; st.mark = null; },
    get visible() { return mesh.visible; },
    setGlyphs(glyphs) { st.glyphs = glyphs; if (st.mark) rebuild(); },
    moveTo(x, z) {
      if (bounds) { x = Math.min(bounds.x1, Math.max(bounds.x0, x)); z = Math.min(bounds.z1, Math.max(bounds.z0, z)); }
      st.x = x; st.z = z; rebuild();
    },
    resize(k) { st.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, st.scale * k)); rebuild(); },
    rotate(a) { st.turn = (st.turn + a) % (Math.PI * 2); rebuild(); },
    reset() { this.show(st.mark, st.glyphs); },
    // Is the ground point on the board?
    hit(x, z) {
      if (!mesh.visible || !frame) return false;
      const f = frame, u = (x - f.x) * f.dx + (z - f.z) * f.dz, v = (x - f.x) * f.ux + (z - f.z) * f.uz;
      return u >= f.a && u <= f.b && v >= f.c && v <= f.d;
    },
  };
}
