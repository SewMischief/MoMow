import { test, expect } from '@playwright/test';

const ready = async (page) => { await page.goto('./'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }); if (await page.locator('#start.open').count()) await page.click('[data-start="paint"]'); await page.waitForTimeout(300); };

// Screen point of a ground point (x, 0, z), from the camera's matrices.
const screenOf = (page, x, z) => page.evaluate(({ x, z }) => {
  const c = window.__stage.camera, v = [x, 0, z, 1];
  const mul = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
  const q = mul(c.projectionMatrix.elements, mul(c.matrixWorldInverse.elements, v));
  const r = document.getElementById('view').getBoundingClientRect();
  return [r.left + (q[0] / q[3] + 1) / 2 * r.width, r.top + (1 - q[1] / q[3]) / 2 * r.height];
}, { x, z });

async function touch(page, type, x, y) {
  await page.evaluate(({ type, x, y }) => {
    document.getElementById('view').dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: x, clientY: y }));
  }, { type, x, y });
}

test('a stencil can be moved, resized, given a new font, and painted through', async ({ page }, info) => {
  await ready(page);
  await page.evaluate(() => {
    for (const t of window.__runner.tasks) if (t.tool === 'line') { t.done = true; t.progress = 1; }
    window.__pick('tens');
    const w = window.__walker.state; w.x = 40; w.z = -4; w.hx = 0; w.hz = -1;
  });
  await page.waitForFunction(() => window.__stencil.state.mode === 'place');
  await page.waitForTimeout(1500); // camera settles
  const start = await page.evaluate(() => ({ ...window.__board.state, mark: undefined, glyphs: undefined }));

  // Slide the stencil with one finger.
  const [sx, sy] = await screenOf(page, start.x, start.z);
  await touch(page, 'pointerdown', sx, sy);
  await touch(page, 'pointermove', sx + 40, sy);
  await touch(page, 'pointermove', sx + 80, sy);
  await touch(page, 'pointerup', sx + 80, sy);
  const moved = await page.evaluate(() => window.__board.state);
  expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(0.3);

  await page.click('[data-s="bigger"]');
  await page.click('[data-s="left"]');
  await page.click('[data-s="font"]');
  await page.waitForFunction(() => window.__stencil.state.font === 'graduate' && !window.__stencil.state.busy);
  const st = await page.evaluate(() => window.__board.state);
  expect(st.scale).toBeCloseTo(1.15, 2);
  expect(st.turn).not.toBe(0);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-stencil-place.png` });

  // Ready, then spray over the whole board: paint lands only in the letters.
  await page.click('[data-s="ready"]');
  expect(await page.evaluate(() => window.__stencil.state.mode)).toBe('paint');
  await page.evaluate(() => {
    const P = window.__painting, B = window.__board.placed, r = B.h * 2.2;
    P.begin('white', 1, 'stencil');
    for (let z = B.z - r; z <= B.z + r; z += 0.5) for (let x = B.x - r; x <= B.x + r; x += 0.2) P.add(x, z);
    P.end();
  });
  const first = await page.evaluate(() => window.__stencil.state.markId);
  expect(await page.evaluate((id) => window.__painting.progress(id), first)).toBeGreaterThan(0.95);
  expect(await page.evaluate(() => window.__painting.neatness())).toBe(1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-stencil-painted.png` });

  // A covered mark lifts the stencil and lays the next one.
  await page.evaluate(() => window.__stencil.check());
  await page.waitForFunction((id) => window.__stencil.state.mode === 'place' && window.__stencil.state.markId !== id, first);
});

test('touch-ups use the spray can', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => window.__pick('touch-ups'));
  await expect(page.locator('#c-action .btn')).toHaveText('SPRAY');
  await page.keyboard.down(' ');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__painting.history.length && window.__painting.history.at(-1).stroke.points.length > 4, null, { timeout: 60000 });
  await page.keyboard.up('w');
  await page.keyboard.up(' ');
  const s = await page.evaluate(() => { const k = window.__painting.history.at(-1).stroke; return { tool: k.tool, width: k.width }; });
  expect(s).toEqual({ tool: 'spray', width: 0.35 });
});
