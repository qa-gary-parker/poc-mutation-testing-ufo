import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkClone, denial, makeClone, scrubber } from '../scripts/ch6-lib.mjs';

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

describe('chapter 6: machine paths stay out of the results', () => {
  it('scrubs a denied command before the cut at 120 characters', () => {
    const clone = realpathSync(dir);
    const command = `ls ${dirname(clone)} ${os.tmpdir()}; mkdir -p ${clone}/agent && cd ${clone} && ${'x'.repeat(200)}`;
    const line = denial({ tool_name: 'Bash', tool_input: { command } }, scrubber(clone));
    expect(line).toBe(`Bash: {"command":"ls <tmp> <tmp>; mkdir -p <clone>/agent && cd <clone> && ${'x'.repeat(52)}`);
  });

  it('has no machine path in a committed run', () => {
    const out = join('results', 'ch6-agent');
    const leaks = readdirSync(out, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name))
      .filter((f) => /\/private\/|\/var\/folders|\/Users\//.test(readFileSync(f, 'utf8')));
    expect(leaks).toEqual([]);
  });
});
