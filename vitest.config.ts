import { defineConfig } from 'vitest/config';

export default defineConfig({
  cacheDir: '.cache/vite',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Vitest's own limit is 5 s. Runs of the whole plant over days take up to 6 s alone since it has a third line
    // (phase 32), and two or three times that beside other suites; a hung test still fails.
    testTimeout: 20_000,
  },
});
