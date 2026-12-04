import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// ufo's suite plus the tests an agent writes in agent/. Like kills/ in chapter 4, agent/ imports "../src".
export default defineConfig({
  resolve: {
    alias: [{ find: /^\.\.\/src$/, replacement: fileURLToPath(new URL('./subject/src', import.meta.url)) }],
  },
  test: {
    include: ['subject/test/**/*.test.ts', 'agent/**/*.test.ts'],
  },
});
