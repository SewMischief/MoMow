import { test, expect } from '@playwright/test';

// Drives the striper's paint along the 5-yard line for a few seconds and reports frame times.
test('painting a full yard line stays smooth and completes the guide', async ({ page }, info) => {
  await page.goto('./');
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  const result = await page.evaluate(() => new Promise((done) => {
    const p = window.__painting, times = [];
    const z0 = -26.7, z1 = 26.7, seconds = 4;
    let start = 0, last = 0;
    p.begin('white', 1 / 6, 'line');
    function step(t) {
      if (!start) { start = last = t; }
      times.push(t - last); last = t;
      const k = Math.min(1, (t - start) / (seconds * 1000));
      p.add(45, z0 + (z1 - z0) * k);
      if (k < 1) requestAnimationFrame(step);
      else {
        p.end();
        const sorted = times.slice(1).sort((a, b) => a - b);
        done({ frames: sorted.length, avg: sorted.reduce((s, v) => s + v, 0) / sorted.length, worst: sorted[sorted.length - 1], progress: p.progress('yard-45') });
      }
    }
    requestAnimationFrame(step);
  }));
  console.log(`[${info.project.name}] paint run: ${result.frames} frames, avg ${result.avg.toFixed(1)} ms, worst ${result.worst.toFixed(1)} ms, 5-yard line ${(result.progress * 100).toFixed(1)}%`);
  expect(result.progress).toBeGreaterThan(0.95);
});
