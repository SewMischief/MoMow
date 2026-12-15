import { defineConfig } from '@playwright/test';

// Local cloud sessions can point CHROME_PATH at a preinstalled Chrome; CI uses Playwright's own browsers.
const exe = process.env.CHROME_PATH;
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const chromium = (name, viewport) => ({
  name, use: { browserName: 'chromium', viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: false,
    launchOptions: { args: gl, ...(exe ? { executablePath: exe } : {}) } },
});
const webkit = (name, viewport) => ({
  name, use: { browserName: 'webkit', viewport, deviceScaleFactor: 2, hasTouch: true },
});

const IPHONE = { width: 844, height: 390 };
const IPAD = { width: 1180, height: 820 };

export default defineConfig({
  testDir: 'tests/smoke',
  timeout: 150000, // cloud machines render 3D in software, so pages are slow
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/MoMow/' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/MoMow/', reuseExistingServer: true },
  projects: exe
    ? [chromium('iphone', IPHONE), chromium('ipad', IPAD)]
    : [webkit('iphone', IPHONE), webkit('ipad', IPAD), chromium('iphone-chromium', IPHONE)],
});
