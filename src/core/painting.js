import { Mesh, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, AlwaysStencilFunc, ReplaceStencilOp } from 'three';
import { createPaintLayer } from './paint.js';
import { createCoverage } from './coverage.js';
import { markPolygons, fillPolygons } from './markings.js';

// Ties the visible paint to the coverage grid for one job.
// area: the work area in yards. marks: all arena marks. todo: ids still to paint.
//
// Free paint (lines, spray) goes on the main layer. Each laid stencil opens a
// "stencil session": a GPU stencil mask of the stencil's holes plus its own paint
// layer that only shows inside that mask, and a matching cell mask for coverage.
// Stencil sessions draw before the main layer, so later touch-ups cover them.
const UNDO_STEPS = 10;
const MAX_SESSIONS = 250;
const r2 = (v) => Math.round(v * 100) / 100;

export function createPainting(stage, { palette, area, marks, todo }) {
  const layer = createPaintLayer(palette);
  stage.scene.add(layer.mesh);
  const layers = [layer];
  stage.onTick(() => { for (const l of layers) l.flush(); });

  const coverage = createCoverage(area);
  for (const mk of marks) {
    if (!todo.includes(mk.id)) continue;
    const { color, polygons } = markPolygons(mk);
    coverage.addTarget(mk.id, color, polygons);
  }

  const history = [];   // { layer, stroke } in paint order, for undo
  let undoFloor = 0;    // history entries below this belong to finished tasks
  let session = null, sessions = 0;
  let active = null;    // the stroke being painted

  function openStencil(polygons, markId = null) {
    closeStencil();
    const ref = (sessions++ % MAX_SESSIONS) + 1;
    const order = -1.5 + sessions * 0.0005;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(fillPolygons(polygons), 3));
    const mask = new Mesh(geo, new MeshBasicMaterial({
      colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilRef: ref, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
    }));
    mask.renderOrder = order;
    mask.frustumCulled = false;
    const l = createPaintLayer(palette, { stencilRef: ref, renderOrder: order + 0.0002, startVerts: 6000 });
    stage.scene.add(mask, l.mesh);
    layers.push(l);
    session = { layer: l, mask, clip: coverage.mask(polygons), polygons, markId };
    return session;
  }

  // Stop painting through the current stencil. A session with no paint is thrown away.
  function closeStencil() {
    const s = session;
    session = null;
    if (!s || s.layer.strokes.length) return;
    stage.scene.remove(s.mask, s.layer.mesh);
    s.mask.geometry.dispose(); s.mask.material.dispose(); s.layer.dispose();
    layers.splice(layers.indexOf(s.layer), 1);
  }

  return {
    layer, coverage, history,
    begin(color, width, tool) {
      undoFloor = Math.max(undoFloor, history.length + 1 - UNDO_STEPS); // keep at most 10 undo steps
      const l = session ? session.layer : layer;
      const stroke = l.begin(color, width, tool);
      if (session) stroke.clip = session.clip;
      history.push({ layer: l, stroke, session });
      active = l;
      return stroke;
    },
    add(x, z) {
      if (!active || !active.add(x, z)) return false;
      coverage.stampTail(active.strokes[active.strokes.length - 1]);
      return true;
    },
    end() {
      if (!active) return null;
      const s = active.end();
      if (s && !s.points.length) history.pop();
      active = null;
      return s;
    },
    canUndo: () => history.length > undoFloor,
    undo() {
      if (active) this.end();
      if (!this.canUndo()) return null;
      const { layer: l } = history.pop();
      const s = l.undo();
      coverage.unstamp(s, history.map((h) => h.stroke));
      return s;
    },
    // Undo works only within the current task (or the current stencil).
    newTask() { undoFloor = history.length; },
    openStencil, closeStencil,
    // Plain data for the save file: every stroke in paint order, and the stencils they went through.
    snapshot() {
      const sessions = [], index = new Map();
      const strokes = history.map(({ stroke: k, session: ss }) => {
        if (ss && !index.has(ss)) { index.set(ss, sessions.length); sessions.push({ markId: ss.markId, polygons: ss.polygons.map((p) => p.map(([x, z]) => [r2(x), r2(z)])) }); }
        return { tool: k.tool, color: k.color, width: k.width, s: ss ? index.get(ss) : -1, p: k.points.map(r2) };
      });
      return { sessions, strokes };
    },
    // Repaint a snapshot (on load). Undo starts fresh afterwards.
    restore({ sessions = [], strokes = [] }) {
      const opened = [];
      for (const k of strokes) {
        if (k.s >= 0) {
          if (!opened[k.s]) {
            const ss = sessions[k.s];
            if (ss.markId) coverage.replaceTarget(ss.markId, ss.polygons);
            opened[k.s] = openStencil(ss.polygons, ss.markId);
          }
          session = opened[k.s];
        } else session = null;
        this.begin(k.color, k.width, k.tool);
        for (let i = 0; i + 1 < k.p.length; i += 2) this.add(k.p[i], k.p[i + 1]);
        this.end();
      }
      session = null;
      this.newTask();
    },
    get stencilOpen() { return !!session; },
    get stencilPainted() { return !!session && session.layer.strokes.length > 0; },
    progress: (id) => coverage.progress(id),
    neatness: () => coverage.neatness(),
  };
}
