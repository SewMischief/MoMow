import { test, expect } from '@playwright/test';

const load = async (page) => { await page.goto('./'); await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }); };
const paintYard5 = (page) => page.evaluate(() => {
  const P = window.__painting;
  P.begin('white', 1 / 6, 'line'); for (let z = -26.8; z <= 26.8; z += 0.1) P.add(45, z); P.end();
});

test('closing and reopening resumes the job', async ({ page }) => {
  await load(page);
  await page.click('[data-start="paint"]');
  await paintYard5(page);
  await page.evaluate(() => { window.__runner.check(); window.__save(); });
  const before = await page.evaluate(() => ({ p: window.__painting.progress('yard-45'), cur: window.__runner.current.id }));
  expect(before.cur).toBe('hashes-6-9');
  await load(page);
  await expect(page.locator('#start')).not.toHaveClass(/open/);
  const after = await page.evaluate(() => ({ p: window.__painting.progress('yard-45'), cur: window.__runner.current.id }));
  expect(after.cur).toBe(before.cur);
  expect(after.p).toBeCloseTo(before.p, 2);
});

test('works offline after the first visit', async ({ page, context }) => {
  await load(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await load(page);
  expect(await page.evaluate(() => typeof window.__runner)).toBe('object');
  await context.setOffline(false);
});

test('finishing sweeps the camera and shows the score card', async ({ page }, info) => {
  await load(page);
  await page.click('[data-start="paint"]');
  await paintYard5(page);
  await page.evaluate(() => window.__finish());
  await page.waitForSelector('#score.open', { timeout: 60000 });
  await page.screenshot({ path: `test-results/shots/${info.project.name}-score.png` });
  expect(await page.locator('#score .big-stars svg').count()).toBe(3);
  await page.click('[data-score="keep"]');
  await load(page);
  await expect(page.locator('#score')).not.toHaveClass(/open/); // the card shows once
});

test('portrait shows the turn-your-phone card', async ({ page }) => {
  await load(page);
  const v = page.viewportSize();
  await page.setViewportSize({ width: v.height, height: v.width });
  await expect(page.locator('#portrait')).toBeVisible();
});
