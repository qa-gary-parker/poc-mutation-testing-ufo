import { defineConfig } from 'vitest/config';

// The checks on results/. ufo's suite has its own config: vitest.subject.config.ts.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
