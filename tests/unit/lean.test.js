import { describe, it, expect } from 'vitest';
import { createLean } from '../../src/core/lean.js';

describe('lean texture (mowing stripes)', () => {
  it('mowing leans the grass the way the mower went and marks it cut', () => {
    const l = createLean({ x0: 0, z0: 0, x1: 10, z1: 10 });
    l.shaggy();
    expect(l.leanAt(5, 5)[2]).toBe(false);
    l.mow(5, 1, 5, 9, 1.4);
    const [lx, lz, cut] = l.leanAt(5, 5);
    expect(cut).toBe(true);
    expect(lx).toBeCloseTo(0, 1);
    expect(lz).toBeCloseTo(1, 1);
    l.mow(5, 9, 5, 1, 1.4); // back the other way flips the lean
    expect(l.leanAt(5, 5)[1]).toBeCloseTo(-1, 1);
    expect(l.leanAt(8, 5)[2]).toBe(false); // outside the deck
  });
  it('measures how much of the Mow region is done', () => {
    const l = createLean({ x0: 0, z0: 0, x1: 10, z1: 10 });
    l.setRegion({ x0: 2, z0: 0, x1: 4, z1: 10 });
    l.mow(2.7, 0, 2.7, 10, 1.4);
    expect(l.progress()).toBeGreaterThan(0.6);
    expect(l.progress()).toBeLessThan(0.8);
    l.mow(3.3, 10, 3.3, 0, 1.4);
    expect(l.progress()).toBeGreaterThan(0.95);
  });
  it('starts freshly striped in 5-yard bands', () => {
    const l = createLean({ x0: 0, z0: 0, x1: 20, z1: 10 });
    l.striped(5);
    expect(l.leanAt(2, 5)[1]).toBeCloseTo(-l.leanAt(7, 5)[1], 5);
  });
});
