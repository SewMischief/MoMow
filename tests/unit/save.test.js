import { describe, it, expect } from 'vitest';
import { Scene } from 'three';
import { encode, decode, checksum, saveGame, loadGame, clearGame, SAVE_VERSION, _MIGRATE } from '../../src/core/save.js';
import { createPainting } from '../../src/core/painting.js';
import { createLean } from '../../src/core/lean.js';
import { PAINTS } from '../../src/library/palette.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

describe('save and load', () => {
  it('round-trips and rejects damage', () => {
    const t = encode({ tasks: [{ id: 'a', done: true }] });
    expect(decode(t).tasks[0].done).toBe(true);
    expect(decode(t.replace('true', 'fals'))).toBeNull();
    expect(decode('not json')).toBeNull();
  });
  it('upgrades old save versions and ignores unknown ones', () => {
    const old = JSON.stringify({ v: SAVE_VERSION - 1, tasks: [] });
    const wrap = (body) => JSON.stringify({ sum: checksum(body), body });
    expect(decode(wrap(old))).toBeNull(); // no upgrade path yet
    _MIGRATE[SAVE_VERSION - 1] = (s) => ({ ...s, v: SAVE_VERSION, upgraded: true });
    expect(decode(wrap(old)).upgraded).toBe(true);
    delete _MIGRATE[SAVE_VERSION - 1];
    expect(decode(wrap(JSON.stringify({ v: SAVE_VERSION + 1 })))).toBeNull();
  });
  it('one slot per job, and Start over clears it', () => {
    const store = memory();
    saveGame('job', { n: 1 }, store); saveGame('job', { n: 2 }, store);
    expect(loadGame('job', store).n).toBe(2);
    clearGame('job', store);
    expect(loadGame('job', store)).toBeNull();
  });
  it('paint, stencils, and coverage come back the same after a reload', () => {
    const stage = { scene: new Scene(), onTick() {} };
    const marks = [{ id: 'line', kind: 'rect', x0: 4.9, z0: 1, x1: 5.1, z1: 9, color: 'white' }, { id: 'box', kind: 'rect', x0: 2, z0: 2, x1: 4, z1: 4, color: 'red' }];
    const make = () => createPainting(stage, { palette: PAINTS, area: { x0: 0, z0: 0, x1: 10, z1: 10, res: 16 }, marks, todo: ['line', 'box'] });
    const a = make();
    a.begin('white', 1 / 6, 'line'); for (let z = 0.8; z < 9.3; z += 0.1) a.add(5, z); a.end();
    const moved = [[[6, 6], [8, 6], [8, 8], [6, 8]]];
    a.coverage.replaceTarget('box', moved); a.openStencil(moved, 'box');
    a.begin('red', 1, 'stencil'); for (let z = 6.25; z < 8; z += 0.5) for (let x = 5.5; x <= 8.5; x += 0.25) a.add(x, z); a.end();
    a.closeStencil();
    const snap = JSON.parse(JSON.stringify(a.snapshot()));
    const b = make();
    b.restore(snap);
    for (const id of ['line', 'box']) expect(b.progress(id)).toBeCloseTo(a.progress(id), 2);
    expect(b.neatness()).toBeCloseTo(a.neatness(), 2);
    expect(b.canUndo()).toBe(false);
  });
  it('mowing stripes come back the same', () => {
    const a = createLean({ x0: 0, z0: 0, x1: 10, z1: 10 });
    a.striped(5); a.setRegion({ x0: 0, z0: 0, x1: 10, z1: 10 }); a.mow(2, 1, 2, 9, 1.4);
    const b = createLean({ x0: 0, z0: 0, x1: 10, z1: 10 });
    b.shaggy();
    expect(b.restore(JSON.parse(JSON.stringify(a.snapshot())))).toBe(true);
    expect(b.leanAt(2, 5)).toEqual(a.leanAt(2, 5));
    expect(b.leanAt(7, 5)).toEqual(a.leanAt(7, 5));
    expect(b.progress()).toBeCloseTo(a.progress(), 5);
  });
});
