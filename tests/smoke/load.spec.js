import { test, expect } from '@playwright/test';

test('loads, draws a frame, and logs no errors', async ({ page }, info) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('./');
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/shots/${info.project.name}.png` });
  expect(errors).toEqual([]);
});
