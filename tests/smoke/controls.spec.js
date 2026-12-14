import { test, expect } from '@playwright/test';

const ready = async (page) => { await page.goto('./'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }); if (await page.locator('#start.open').count()) await page.click('[data-start="paint"]'); await page.waitForTimeout(300); };

// Sends touch-style pointer events to an element (lets two fingers be down at once).
async function pointer(page, sel, type, id, dx = 0, dy = 0) {
  await page.evaluate(({ sel, type, id, dx, dy }) => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, bubbles: true, clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2 + dy }));
  }, { sel, type, id, dx, dy });
}

test('the 5-yard line can be painted by touch alone, and Undo takes it back', async ({ page }, info) => {
  await ready(page);
  // Aim the stick so the painter walks along the line (+z), whatever the camera angle.
  const [fx, fz] = await page.evaluate(() => window.__cam.forward());
  const R = 60;
  await pointer(page, '#c-stick', 'pointerdown', 1);
  await pointer(page, '#c-stick', 'pointermove', 1, fx * R, -fz * R);
  await pointer(page, '#c-action', 'pointerdown', 2);
  await page.waitForFunction(() => window.__walker.state.z > 0, null, { timeout: 120000, polling: 200 });
  await pointer(page, '#c-action', 'pointerup', 2);
  await pointer(page, '#c-stick', 'pointerup', 1);
  await page.waitForTimeout(200);
  const done = await page.evaluate(() => window.__painting.progress('yard-45'));
  await page.screenshot({ path: `test-results/shots/${info.project.name}-painted.png` });
  console.log(`[${info.project.name}] painted by touch: ${(done * 100).toFixed(0)}% of the 5-yard line`);
  expect(done).toBeGreaterThan(0.3); // walked from 7 yd in to midfield width: about 40% of the line
  await pointer(page, '#c-undo', 'pointerup', 3);
  expect(await page.evaluate(() => window.__painting.progress('yard-45'))).toBe(0);
});

test('a moved, resized control survives a reload', async ({ page }) => {
  await ready(page);
  await page.click('#menu-btn');
  await page.click('[data-m="arrange"]');
  const before = await page.locator('#c-action').boundingBox();
  await pointer(page, '#c-action', 'pointerdown', 5);
  await pointer(page, '#c-action', 'pointermove', 5, -200, -60);
  await pointer(page, '#c-action', 'pointerup', 5, -200, -60);
  await pointer(page, '#c-action', 'pointerdown', 6);
  await pointer(page, '#c-action', 'pointerup', 6);
  await page.click('.size-pick [data-s="big"]');
  await page.click('[data-a="done"]');
  const moved = await page.locator('#c-action').boundingBox();
  expect(moved.x).toBeLessThan(before.x - 150);
  expect(moved.width).toBeGreaterThan(before.width * 1.3);
  await ready(page);
  const after = await page.locator('#c-action').boundingBox();
  expect(Math.abs(after.x - moved.x)).toBeLessThan(20);
  expect(Math.abs(after.width - moved.width)).toBeLessThan(2);
});
