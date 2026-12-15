import { test, expect } from '@playwright/test';

const load = async (page) => { await page.goto('./'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }); };

// Renders one frame and reads the brightness of the ground at two field points.
const read = (page, pts) => page.evaluate((pts) => {
  const st = window.__stage, cam = st.camera, gl = st.renderer.getContext();
  st.renderer.render(st.scene, cam);
  const mul = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
  return pts.map(([x, z]) => {
    const q = mul(cam.projectionMatrix.elements, mul(cam.matrixWorldInverse.elements, [x, 0, z, 1]));
    const px = Math.round((q[0] / q[3] + 1) / 2 * gl.drawingBufferWidth), py = Math.round((q[1] / q[3] + 1) / 2 * gl.drawingBufferHeight);
    const out = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return out[0] + out[1] + out[2];
  });
}, pts);
// Slow machines (CI) may still be moving the camera into place: read until both points are on screen.
async function brightness(page, pts) {
  for (let i = 0; i < 30; i++) {
    const v = await read(page, pts);
    if (v.every((b) => b > 0)) return v;
    await page.waitForTimeout(500);
  }
  return read(page, pts);
}

test('"Grass is good" skips straight to painting', async ({ page }) => {
  await load(page);
  await page.click('[data-start="paint"]');
  expect(await page.evaluate(() => window.__runner.current.id)).toBe('yard-5');
  expect(await page.evaluate(() => window.__runner.tasks.find((t) => t.id === 'mow').hidden)).toBe(true);
});

test('mowing leaves stripes that flip light and dark as the camera orbits', async ({ page }, info) => {
  await load(page);
  await page.click('[data-start="mow"]');
  await expect(page.locator('#c-action .btn')).toHaveText('MOW');
  // Two passes across the field at x = 44 and x = 46, in opposite directions.
  await page.evaluate(() => {
    const L = window.__lean;
    L.mow(44, -20, 44, 20, 1.4); L.mow(46, 20, 46, -20, 1.4);
    const w = window.__walker.state; w.x = 45; w.z = 0;
    Object.assign(window.__cam.state, { yaw: 0, pitch: 0.6, across: 14 });
  });
  await page.waitForTimeout(2500);
  const [a1, b1] = await brightness(page, [[44, 2], [46, 2]]);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-mow-a.png` });
  await page.evaluate(() => { window.__cam.state.yaw = Math.PI; });
  await page.waitForTimeout(3000);
  const [a2, b2] = await brightness(page, [[44, -2], [46, -2]]);
  await page.screenshot({ path: `test-results/shots/${info.project.name}-mow-b.png` });
  console.log(`[${info.project.name}] stripes: view 1 ${a1} vs ${b1}, view 2 ${a2} vs ${b2}`);
  expect(Math.sign(a1 - b1)).toBe(-Math.sign(a2 - b2));
  expect(Math.abs(a1 - b1)).toBeGreaterThan(10);
  expect(await page.evaluate(() => window.__runner.current.id)).toBe('mow');
});
