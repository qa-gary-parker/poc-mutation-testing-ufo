import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// ufo's suite plus the chapter 4 tests. kills/ imports "../src" like ufo's own tests,
// so its files drop into subject/test unchanged.
export default defineConfig({
  resolve: {
    alias: [{ find: /^\.\.\/src$/, replacement: fileURLToPath(new URL('./subject/src', import.meta.url)) }],
  },
  test: {
    include: ['subject/test/**/*.test.ts', 'kills/**/*.test.ts'],
  },
});
