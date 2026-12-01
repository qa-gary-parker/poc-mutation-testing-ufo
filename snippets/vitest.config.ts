import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['snippets/gaps.test.ts'],
  },
});
