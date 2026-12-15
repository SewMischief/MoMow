import { DONE_AT } from './jobs.js';
import { FONTS, loadFont } from '../library/fonts/index.js';

// The stencil task, one mark at a time: lay the stencil (place mode), then paint
// through it (paint mode). When a mark is covered the stencil lifts and the next
// mark's stencil is laid. Fonts load only when picked.
export function createStencilTool({ painting, board, marks, onChange = () => {} }) {
  const byId = new Map(marks.map((m) => [m.id, m]));
  const st = { mode: 'off', markId: null, font: FONTS[0].id, busy: false };
  let task = null;

  async function glyphs() { return loadFont(st.font); }

  async function next() {
    const id = task && task.marks.find((m) => painting.progress(m) < DONE_AT);
    if (!id) { stop(); return; }
    st.markId = id; st.mode = 'place';
    board.show(byId.get(id), await glyphs());
    onChange(st);
  }
  function stop() {
    painting.closeStencil(); board.hide();
    task = null; st.mode = 'off'; st.markId = null;
    onChange(st);
  }

  return {
    state: st,
    get fontName() { return FONTS.find((f) => f.id === st.font).name; },
    start(t) { task = t; painting.closeStencil(); return next(); },
    stop,
    // Place mode buttons.
    async act(action) {
      if (st.mode === 'place') {
        if (action === 'bigger') board.resize(1.15);
        if (action === 'smaller') board.resize(1 / 1.15);
        if (action === 'left') board.rotate(Math.PI / 12);
        if (action === 'right') board.rotate(-Math.PI / 12);
        if (action === 'reset') board.reset();
        if (action === 'font' && !st.busy) {
          st.busy = true; onChange(st);
          st.font = FONTS[(FONTS.findIndex((f) => f.id === st.font) + 1) % FONTS.length].id;
          board.setGlyphs(await glyphs());
          st.busy = false;
        }
        if (action === 'ready') {
          painting.coverage.replaceTarget(st.markId, board.polygons);
          painting.openStencil(board.polygons, st.markId);
          painting.newTask();
          st.mode = 'paint';
        }
      } else if (st.mode === 'paint' && action === 'move') {
        painting.closeStencil();
        st.mode = 'place';
      }
      onChange(st);
    },
    // After paint lands: lift the stencil once its mark is covered.
    check() {
      if (st.mode !== 'paint' || painting.progress(st.markId) < DONE_AT) return false;
      painting.closeStencil(); board.hide();
      next();
      return true;
    },
    get painting() { return st.mode === 'paint'; },
  };
}
