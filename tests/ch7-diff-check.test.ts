import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkTaskClone, makeTaskClone } from '../scripts/ch7-lib.mjs';

let dir: string;
beforeAll(() => {
  dir = makeTaskClone('filterQuery', false);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('chapter 7: the diff check that fails an agent run', () => {
  it('starts clean on the reverted subject', () => {
    expect(checkTaskClone(dir)).toEqual([]);
    expect(readFileSync(join(dir, 'subject', 'src', 'utils.ts'), 'utf8')).not.toContain('export function filterQuery');
  });

  it('accepts edits and new files under subject/src and subject/test, and build output', () => {
    appendFileSync(join(dir, 'subject', 'src', 'utils.ts'), '\nexport const x = 1;\n');
    writeFileSync(join(dir, 'subject', 'test', 'new.test.ts'), 'import { it } from "vitest";\nit("x", () => {});\n');
    mkdirSync(join(dir, 'coverage'));
    writeFileSync(join(dir, 'coverage', 'lcov.info'), '');
    expect(checkTaskClone(dir)).toEqual([]);
  });

  it('fails an edit to the licence, the package file, a new root file, and a file in agent/', () => {
    appendFileSync(join(dir, 'subject', 'LICENSE'), 'x');
    appendFileSync(join(dir, 'package.json'), ' ');
    writeFileSync(join(dir, 'extra.ts'), '');
    writeFileSync(join(dir, 'agent', 'a.test.ts'), '');
    expect(checkTaskClone(dir).sort()).toEqual(['?? agent/a.test.ts', '?? extra.ts', 'M package.json', 'M subject/LICENSE']);
  });
});

describe('chapter 7: machine paths stay out of the results', () => {
  it('has no machine path in a committed run', () => {
    const out = join('results', 'ch7-gates');
    const leaks = readdirSync(out, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name))
      .filter((f) => /\/private\/|\/var\/folders|\/Users\/|\/tmp\//.test(readFileSync(f, 'utf8')));
    expect(leaks).toEqual([]);
  });
});
