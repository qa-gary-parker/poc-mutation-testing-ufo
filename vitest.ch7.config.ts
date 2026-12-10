import { defineConfig } from 'vitest/config';

// ufo's suite with v8 coverage of subject/src. The coverage gate reads the lcov file.
export default defineConfig({
  test: {
    include: ['subject/test/**/*.test.ts'],
    coverage: { provider: 'v8', reporter: ['lcov'], include: ['subject/src/**/*.ts'] },
  },
});
