import { describe, it, expect } from 'vitest';
import { Scene } from 'three';
import { createPainting } from '../../src/core/painting.js';
import { scoreJob, stars } from '../../src/core/score.js';
import { PAINTS } from '../../src/library/palette.js';

const stage = { scene: new Scene(), onTick() {} };
const marks = [{ id: 'line', kind: 'rect', x0: 5 - 1 / 12, z0: 1, x1: 5 + 1 / 12, z1: 9, color: 'white' }];
const segments = [[5, 1, 5, 9]];
const make = () => createPainting(stage, { palette: PAINTS, area: { x0: 0, z0: 0, x1: 10, z1: 10, res: 16 }, marks, todo: ['line'] });
const line = (p, x, tool = 'line', color = 'white') => { p.begin(color, 1 / 6, tool); for (let z = 1; z <= 9; z += 0.1) p.add(x, z); p.end(); };

describe('score card', () => {
  it('stars: 3 at 90%, 2 at 75%, otherwise 1', () => {
    expect([stars(0.95), stars(0.8), stars(0.3)]).toEqual([3, 2, 1]);
  });
  it('a clean, straight line gets 3 stars', () => {
    const p = make(); line(p, 5);
    const s = scoreJob({ painting: p, marks: ['line'], segments });
    expect(s.stars).toBe(3);
    expect(s.straightness).toBe(1);
  });
  it('a wobbly line off the guide scores lower', () => {
    const p = make(); line(p, 5.6);
    const s = scoreJob({ painting: p, marks: ['line'], segments });
    expect(s.straightness).toBe(0);
    expect(s.neatness).toBeLessThan(0.5);
    expect(s.stars).toBe(1);
  });
  it('touch-up spray never lowers the score', () => {
    const p = make(); line(p, 5);
    const before = scoreJob({ painting: p, marks: ['line'], segments });
    line(p, 2, 'spray', 'red');
    const after = scoreJob({ painting: p, marks: ['line'], segments });
    expect(after.neatness).toBe(before.neatness);
  });
});
