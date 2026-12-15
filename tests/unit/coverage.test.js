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

describe('coverage: fast scanline fill', () => {
  it('matches a cell-by-cell inside test for letters with holes', async () => {
    const { footballMarks } = await import('../../src/arenas/football/markings.js');
    const { markPolygons } = await import('../../src/core/markings.js');
    const area = { x0: 37, z0: -29, x1: 63, z1: 29, res: 16 };
    const cov = createCoverage(area);
    const polys = markPolygons(footballMarks().find((m) => m.id === 'endzone-home')).polygons;
    const t0 = performance.now();
    const fast = cov.mask(polys);
    const ms = performance.now() - t0;
    const inside = (x, z, poly) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit; } return hit; };
    const [w, h] = cov.size;
    let diff = 0, n = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = area.x0 + (i + 0.5) / 16, z = area.z0 + (j + 0.5) / 16;
      let hit = false; for (const p of polys) if (inside(x, z, p)) hit = !hit;
      if (hit) n++;
      if (hit !== !!fast[j * w + i]) diff++;
    }
    expect(n).toBeGreaterThan(1000);
    expect(diff).toBeLessThanOrEqual(n * 0.001);
    expect(ms).toBeLessThan(100);
  });
});
