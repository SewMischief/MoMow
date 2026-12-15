import { describe, it, expect } from 'vitest';
import { createCoverage } from '../../src/core/coverage.js';

const stroke = (color, width, ...pts) => ({ color, width, points: pts.flat() });

function setup() {
  const cov = createCoverage({ x0: 0, z0: 0, x1: 10, z1: 10, res: 16 });
  // a 6 inch wide line along z at x = 5
  cov.addRectTarget('line', 'white', 5 - 1 / 12, 1, 5 + 1 / 12, 9);
  return cov;
}

describe('coverage and neatness', () => {
  it('starts empty and neat', () => {
    const cov = setup();
    expect(cov.progress('line')).toBe(0);
    expect(cov.neatness()).toBe(1);
  });
  it('a straight stroke on the line covers it and stays neat', () => {
    const cov = setup();
    cov.stamp(stroke('white', 1 / 6, [5, 0.9], [5, 9.1]));
    expect(cov.progress('line')).toBeGreaterThan(0.95);
    expect(cov.neatness()).toBeGreaterThan(0.95);
  });
  it('half a line is about half done', () => {
    const cov = setup();
    cov.stamp(stroke('white', 1 / 6, [5, 1], [5, 5]));
    expect(cov.progress('line')).toBeGreaterThan(0.45);
    expect(cov.progress('line')).toBeLessThan(0.55);
  });
  it('the wrong colour does not count', () => {
    const cov = setup();
    cov.stamp(stroke('red', 1 / 6, [5, 0.9], [5, 9.1]));
    expect(cov.progress('line')).toBe(0);
  });
  it('paint far off the line lowers neatness', () => {
    const cov = setup();
    cov.stamp(stroke('white', 1 / 6, [5, 0.9], [5, 9.1]));
    cov.stamp(stroke('white', 1 / 6, [2, 1], [2, 9]));
    expect(cov.neatness()).toBeLessThan(0.6);
  });
  it('undo restores the grid, keeping paint from other strokes', () => {
    const cov = setup();
    const a = stroke('white', 1 / 6, [5, 0.9], [5, 5]);
    const b = stroke('white', 1 / 6, [5, 4], [5, 9.1]);
    cov.stamp(a); cov.stamp(b);
    const full = cov.progress('line');
    cov.unstamp(b, [a]);
    expect(cov.progress('line')).toBeLessThan(full);
    expect(cov.progress('line')).toBeGreaterThan(0.45);
  });
});
