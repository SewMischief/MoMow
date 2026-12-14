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
});
