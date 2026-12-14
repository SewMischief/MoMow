import { createPaintLayer } from './paint.js';
import { createCoverage } from './coverage.js';
import { markPolygons } from './markings.js';

// Ties the visible paint layer to the coverage grid for one job.
// area: the work area in yards. marks: all arena marks. todo: ids still to paint.
const UNDO_STEPS = 10;

export function createPainting(stage, { palette, area, marks, todo }) {
  const layer = createPaintLayer(palette);
  stage.scene.add(layer.mesh);
  stage.onTick(() => layer.flush());

  const coverage = createCoverage(area);
  for (const mk of marks) {
    if (!todo.includes(mk.id)) continue;
    const { color, polygons } = markPolygons(mk);
    coverage.addTarget(mk.id, color, polygons);
  }

  let undoFloor = 0; // strokes below this index belong to finished tasks

  return {
    layer, coverage,
    begin(color, width, tool) {
      undoFloor = Math.max(undoFloor, layer.strokes.length + 1 - UNDO_STEPS); // keep at most 10 undo steps
      return layer.begin(color, width, tool);
    },
    add(x, z) {
      if (!layer.add(x, z)) return false;
      coverage.stampTail(layer.strokes[layer.strokes.length - 1]);
      return true;
    },
    end: () => layer.end(),
    canUndo: () => layer.strokes.length > undoFloor,
    undo() {
      if (!this.canUndo()) return null;
      const s = layer.undo();
      coverage.unstamp(s, layer.strokes);
      return s;
    },
    // Undo works only within the current task.
    newTask() { undoFloor = layer.strokes.length; },
    progress: (id) => coverage.progress(id),
    neatness: () => coverage.neatness(),
  };
}
