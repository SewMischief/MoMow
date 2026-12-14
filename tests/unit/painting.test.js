import { describe, it, expect } from 'vitest';
import { Scene } from 'three';
import { createPainting } from '../../src/core/painting.js';
import { PAINTS } from '../../src/library/palette.js';

const stage = { scene: new Scene(), onTick() {} };
const marks = [{ id: 'line', kind: 'rect', x0: 5 - 1 / 12, z0: 1, x1: 5 + 1 / 12, z1: 9, color: 'white' }];
const make = () => createPainting(stage, { palette: PAINTS, area: { x0: 0, z0: 0, x1: 10, z1: 10, res: 16 }, marks, todo: ['line'] });
const paintLine = (p, z0, z1, x = 5) => { p.begin('white', 1 / 6); for (let z = z0; z <= z1 + 1e-9; z += 0.1) p.add(x, z); p.end(); };

describe('painting: strokes, coverage, and undo', () => {
  it('painting along the guide completes it', () => {
    const p = make();
    paintLine(p, 0.8, 9.2);
    expect(p.progress('line')).toBeGreaterThan(0.95);
  });
  it('undo takes back the last stroke and its coverage', () => {
    const p = make();
    paintLine(p, 0.8, 5);
    const half = p.progress('line');
    paintLine(p, 5, 9.2);
    p.undo();
    expect(p.progress('line')).toBeCloseTo(half, 2);
    expect(p.layer.strokes.length).toBe(1);
  });
  it('allows at most 10 undo steps', () => {
    const p = make();
    for (let i = 0; i < 14; i++) paintLine(p, 1, 1.5, 1 + i * 0.3);
    let n = 0;
    while (p.undo()) n++;
    expect(n).toBe(10);
  });
  it('undo stops at the start of the current task', () => {
    const p = make();
    paintLine(p, 1, 2);
    p.newTask();
    paintLine(p, 3, 4);
    expect(p.undo()).toBeTruthy();
    expect(p.undo()).toBeNull();
  });
  it('stencil paint lands only inside the stencil holes', () => {
    const p = make();
    const hole = [[[2, 2], [4, 2], [4, 4], [2, 4]]];
    p.coverage.addTarget('box', 'red', hole);
    p.openStencil(hole);
    p.begin('red', 1, 'stencil');
    for (let x = 1; x <= 5; x += 0.25) for (const z of [2.25, 2.75, 3.25, 3.75]) p.add(x, z);
    p.end();
    expect(p.progress('box')).toBeGreaterThan(0.95);
    expect(p.neatness()).toBe(1); // nothing sprayed past the board
    p.undo();
    expect(p.progress('box')).toBe(0);
  });
  it('a moved stencil target counts where it was laid', () => {
    const p = make();
    p.coverage.addTarget('box', 'red', [[[2, 2], [4, 2], [4, 4], [2, 4]]]);
    const moved = [[[6, 6], [8, 6], [8, 8], [6, 8]]];
    p.coverage.replaceTarget('box', moved);
    p.openStencil(moved);
    p.begin('red', 1, 'stencil');
    for (let z = 6.25; z < 8; z += 0.5) for (let x = 5.5; x <= 8.5; x += 0.25) p.add(x, z);
    p.end();
    expect(p.progress('box')).toBeGreaterThan(0.95);
  });
  it('an unused stencil is thrown away', () => {
    const p = make();
    const before = stage.scene.children.length;
    p.openStencil([[[2, 2], [4, 2], [4, 4], [2, 4]]]);
    p.closeStencil();
    expect(stage.scene.children.length).toBe(before);
  });
});
