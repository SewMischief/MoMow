import { defineConfig } from 'vite';
import { offline } from './scripts/offline.js';

export default defineConfig({
  base: '/MoMow/',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 800 },
  plugins: [offline()],
  test: { include: ['tests/unit/**/*.test.js'] },
});
