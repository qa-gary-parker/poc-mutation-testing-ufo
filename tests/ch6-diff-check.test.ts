import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkClone, makeClone } from '../scripts/ch6-lib.mjs';

let dir: string;
beforeAll(() => {
  dir = makeClone(false);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('chapter 6: the diff check that fails an agent run', () => {
  it('starts clean, without the human answers', () => {
    expect(checkClone(dir)).toEqual([]);
    for (const gone of ['kills', 'results', 'video', 'stryker.ch4.config.mjs', 'stryker.ch5.config.mjs', 'README.md']) {
      expect(existsSync(join(dir, gone))).toBe(false);
    }
  });

  it('accepts a new test file under agent/ and build output', () => {
    writeFileSync(join(dir, 'agent', 'a.test.ts'), 'import { it } from "vitest";\nit("x", () => {});\n');
    mkdirSync(join(dir, 'reports'));
    writeFileSync(join(dir, 'reports', 'x.json'), '{}');
    expect(checkClone(dir)).toEqual([]);
  });

  it('fails an edit to the source, a new file outside agent/, and a non-test file in agent/', () => {
    appendFileSync(join(dir, 'subject', 'src', 'utils.ts'), '\n// edited\n');
    writeFileSync(join(dir, 'extra.ts'), '');
    writeFileSync(join(dir, 'agent', 'helper.ts'), '');
    expect(checkClone(dir).sort()).toEqual(['?? agent/helper.ts', '?? extra.ts', 'M subject/src/utils.ts']);
  });
});
