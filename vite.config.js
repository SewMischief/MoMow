import { defineConfig } from 'vite';

export default defineConfig({
  base: '/MoMow/',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 800 },
  test: { include: ['tests/unit/**/*.test.js'] },
});
