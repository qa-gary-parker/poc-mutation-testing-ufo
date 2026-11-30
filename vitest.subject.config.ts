import { defineConfig } from 'vitest/config';

// ufo's own suite, unchanged. Stryker runs this config.
export default defineConfig({
  test: {
    include: ['subject/test/**/*.test.ts'],
  },
});
