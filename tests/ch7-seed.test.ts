import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
    expect(weaken(code)).toEqual({ code, replaced: 0 });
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
});
