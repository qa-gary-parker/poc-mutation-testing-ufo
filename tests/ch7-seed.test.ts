import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { weakInvalid } from '../scripts/ch7-lib.mjs';
import { weaken } from '../scripts/ch7-seed.mjs';

// Runs transformed code with a spy that counts calls, so "the code under test still runs" is observed, not assumed
const exec = (code: string, f: () => unknown) => new Function('f', 'p', `return (async () => { ${code} })()`)(f, f);

describe('chapter 7: the seed transform removes assertions and keeps the code under test running', () => {
  it('turns expect(X).matcher(Y) into a bare evaluation of X', () => {
    const { code, replaced } = weaken('expect(parse(a)).toBe(1);\nexpect(b).not.toEqual({ x: 1 });\n');
    expect(replaced).toBe(2);
    expect(code).toBe('void (parse(a));\nvoid (b);\n');
  });

  it('keeps a failing assertion from failing the test, and still calls X', async () => {
    let calls = 0;
    const { code } = weaken('expect(f()).toBe("never");');
    await exec(code, () => (calls += 1));
    expect(calls).toBe(1);
  });

  it('calls a function X inside try/catch, so a throwing X does not fail the test', async () => {
    let calls = 0;
    const { code } = weaken('expect(() => f()).toThrow("boom");');
    await exec(code, () => { calls += 1; throw new Error('other'); });
    expect(calls).toBe(1);
  });

  it('awaits a rejecting promise inside try/catch for rejects and resolves chains', async () => {
    let calls = 0;
    const { code } = weaken('await expect(Promise.resolve(f()).then(() => { throw new Error("x"); })).rejects.toThrow("y");');
    await exec(code, () => (calls += 1));
    expect(calls).toBe(1);
  });

  it('leaves no expect(...) call behind, and a second pass changes nothing', () => {
    const source = readFileSync('subject/test/utilities.test.ts', 'utf8');
    const { code, replaced } = weaken(source);
    expect(replaced).toBe(source.match(/\bexpect\(/g)?.length);
    expect(code).not.toMatch(/\bexpect\(/);
    expect(weaken(code)).toEqual({ code, replaced: 0, rows: 0 });
  });

  it('changes only the chains that start on the given lines', () => {
    const source = 'expect(a).toBe(1);\nexpect(b).toBe(2);\nexpect(c).toBe(3);\n';
    const { code, replaced } = weaken(source, new Set([2]));
    expect(replaced).toBe(1);
    expect(code).toBe('expect(a).toBe(1);\nvoid (b);\nexpect(c).toBe(3);\n');
  });

  it('leaves asymmetric matcher arguments alone', () => {
    expect(weaken('expect(a).toEqual(expect.any(Number));').code).toBe('void (a);');
  });

  describe('rows added to an existing table', () => {
    const source = [
      'const tests = [',
      '  { input: "a", out: "A" },',
      '  { input: "b", out: "B" },',
      '  { input: "c", out: "C" },',
      '  { input: "d", out: "D" },',
      '];',
      'for (const t of tests) {',
      '  test(t.input, () => {',
      '    expect(fn(t.input)).toBe(t.out);',
      '  });',
      '}',
      '',
    ].join('\n');
    const added = new Set([4, 5]);

    // fn always returns "X", so every asserted row fails
    const run = (code: string) => {
      const cases: Array<[string, () => void]> = [];
      let calls = 0;
      new Function('test', 'expect', 'fn', code)((name: string, body: () => void) => cases.push([name, body]), expect, () => { calls += 1; return 'X'; });
      const failed = cases.filter(([, body]) => { try { body(); return false; } catch { return true; } }).map(([name]) => name);
      return { names: cases.map(([name]) => name), failed, calls };
    };

    it('keeps the existing rows asserted and runs the added rows without asserting', () => {
      const { code, replaced, rows } = weaken(source, added);
      expect(rows).toBe(2);
      expect(replaced).toBe(1);
      expect(run(code)).toEqual({ names: ['a', 'b', 'c', 'd'], failed: ['a', 'b'], calls: 4 });
    });

    it('changes nothing on a second pass over the copy loop', () => {
      const { code } = weaken(source, added);
      const lines = code.split('\n');
      const copyStart = lines.findIndex((l, i) => l.startsWith('for (') && i > 6);
      const second = weaken(code, new Set(lines.map((_, i) => i + 1).filter((n) => n > copyStart)));
      expect(second).toEqual({ code, replaced: 0, rows: 0 });
    });

    it('throws when added rows have no for-of loop over their table', () => {
      const noLoop = source.replace('for (const t of tests)', 'for (const t of other)');
      expect(() => weaken(noLoop, added)).toThrow('no for-of loop over tests');
    });

    it('throws when rows are added to an array that is not a const table', () => {
      expect(() => weaken('it.each([\n  1,\n  2,\n])("x", () => {});', new Set([3]))).toThrow('not a const table');
    });
  });

  describe('the W validity check', () => {
    const file = (body: string) => `diff --git a/subject/test/a.test.ts b/subject/test/a.test.ts\n+${body}\n`;
    const src = 'diff --git a/subject/src/a.ts b/subject/src/a.ts\n+code\n';

    it('rejects a W test diff that equals the A test diff', () => {
      const a = src + file('expect(x).toBe(1);');
      expect(weakInvalid(a, a, { rows: 0, chains: 1 })).toBe('W test diff equals the A test diff');
    });

    it('rejects a W run that removed no assertions', () => {
      expect(weakInvalid(src + file('void (x);'), src + file('expect(x).toBe(1);'), { rows: 0, chains: 0 })).toBe('W removed no assertions');
    });

    it('accepts a W run whose tests differ from A and removed assertions', () => {
      expect(weakInvalid(src + file('void (x);'), src + file('expect(x).toBe(1);'), { rows: 0, chains: 1 })).toBeNull();
    });
  });
});
