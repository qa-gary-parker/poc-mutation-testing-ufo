import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs without types
import { Witness, applyEdit, diffLines, norm, parseError, ruleBased } from '../scripts/ch8-lib.mjs';

const dir = 'results/ch8-llm';
const read = (...p: string[]) => JSON.parse(readFileSync(join(dir, ...p), 'utf8'));
const summary = read('summary.json');
const readme = readFileSync('README.md', 'utf8');
const section = readme.slice(readme.indexOf('## Chapter 8'), readme.indexOf('## Run it again'));
const runs = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const rng = (m: { min: number; max: number }) => (m.min === m.max ? `${m.min}` : `${m.min}-${m.max}`);
type Mutant = { class?: string; status?: string; judge?: { verdict: string }; find?: string; replace?: string; lines: number[] };

describe('chapter 8: the checks on a mutant', () => {
  const src = 'const a = 1;\nconst b = 2;\nconst c = 3;\n';
  it('applies an edit only when the find text appears exactly once', () => {
    expect(applyEdit(src, { find: 'const b = 2;', replace: 'const b = 5;' }).text).toBe('const a = 1;\nconst b = 5;\nconst c = 3;\n');
    expect(applyEdit(src, { find: 'const d', replace: 'x' }).reason).toBe('find text not in the file');
    expect(applyEdit(src, { find: 'const', replace: 'let' }).reason).toBe('find text appears more than once');
    expect(applyEdit(src, { find: 'const a = 1;', replace: 'const a = 1;' }).reason).toBe('no change');
  });

  it('reports the original lines that differ', () => {
    expect(diffLines(src, 'const a = 1;\nconst b = 5;\nconst c = 3;\n')).toEqual({ from: 2, to: 2, before: 'const b = 2;', after: 'const b = 5;' });
  });

  it('finds syntax errors and treats whitespace as no difference', () => {
    expect(parseError('const a = ;')).toMatch(/Unexpected token/);
    expect(parseError(src)).toBeNull();
    expect(norm('a  b\n c')).toBe(norm('abc'));
  });

  it('tells a real mutant from an equivalent one with a witness', async () => {
    const { source } = ruleBased();
    const guard = 'if (key === "__proto__" || key === "constructor") {';
    const real = applyEdit(source, { find: guard, replace: 'if (false) {' }).text;
    const equivalent = applyEdit(source, { find: 'if (s.length < 2) {', replace: 'if (s.length < 3) {' }).text;
    const w = new Witness();
    try {
      const [orig, mutReal, mutEq] = [await w.bundle(source), await w.bundle(real), await w.bundle(equivalent)];
      const expr = "JSON.stringify(parseQuery('constructor=1'))";
      expect(w.run(orig, expr)).toEqual({ value: '"{}"' });
      expect(w.run(mutReal, expr)).toEqual({ value: '"{\\"constructor\\":\\"1\\"}"' });
      expect(w.run(mutEq, expr)).toEqual(w.run(orig, expr));
    } finally {
      w.dispose();
    }
  }, 60_000);
});

describe('chapter 8: the numbers in the README', () => {
  it('has 5 runs per arm on the pinned tools', () => {
    expect(runs.filter((r) => r.startsWith('R-')).length).toBe(5);
    expect(runs.filter((r) => r.startsWith('L-')).length).toBe(5);
    expect(summary.mixedPins).toBe(false);
    expect(summary.pins).toMatchObject({ model: 'claude-sonnet-5-5', node: 'v24.14.1', vitest: '4.1.5', stryker: '10.1.1' });
    expect(summary.pins.subject.sha).toBe('f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6');
  });

  it('recounts every run summary from its mutants.json', () => {
    for (const r of runs.filter((x) => /^[RL]-/.test(x))) {
      const s = read(r, 'summary.json');
      const list: Mutant[] = read(r, 'mutants.json');
      const judged = list.filter((m) => m.judge);
      const count = (v: string) => judged.filter((m) => m.judge?.verdict === v).length;
      expect([s.equivalent, s.confirmedGap, s.unconfirmed, s.judged]).toEqual([count('judged-equivalent'), count('confirmed-gap'), count('unconfirmed'), judged.length]);
      if (r.startsWith('L-')) {
        const by = (c: string) => list.filter((m) => m.class === c).length;
        expect([s.proposed, s.invalid, s.duplicateInRun, s.duplicateOfRuleBased, s.evaluated]).toEqual([list.length, by('invalid'), by('duplicate-in-run'), by('duplicate-of-rule-based'), by('evaluated')]);
        expect(s.killed + s.survived).toBe(s.evaluated);
        expect(s.survived).toBe(judged.length);
      } else {
        expect(s.matchesChapter3).toBe(true);
        expect(s.counts.total).toBe(list.length);
        expect(judged.length).toBe(s.counts.survived + s.counts.noCoverage);
      }
    }
  });

  it('has an arm R that matches chapter 3 on every run', () => {
    const { mutants } = ruleBased();
    const status = (s: string) => mutants.filter((m: { status: string }) => m.status === s).length;
    for (const r of runs.filter((x) => x.startsWith('R-'))) {
      const s = read(r, 'summary.json');
      expect([s.counts.total, s.counts.survived, s.counts.noCoverage, s.counts.score]).toEqual([78, status('Survived'), status('NoCoverage'), 85.9]);
    }
    expect(summary.arms.R.confirmedGap).toEqual({ min: 9, max: 9, median: 9 });
    expect(summary.arms.R.equivalent).toEqual({ min: 2, max: 2, median: 2 });
    expect(summary.arms.R.confirmedGapLines).toEqual(['48', '53', '62-64']);
  });

  it('has the ranges in the README table', () => {
    const { R, L } = summary.arms;
    const row = (label: string) => section.split('\n').find((l) => l.startsWith(`| ${label}`)) ?? '';
    expect(row('Mutants per run')).toBe(`| Mutants per run | ${rng(R.mutants)} | ${rng(L.proposed)} proposed |`);
    expect(row('Duplicate of a Stryker mutant')).toBe(`| Duplicate of a Stryker mutant | - | ${rng(L.duplicateOfRuleBased)} |`);
    expect(row('Run against')).toBe(`| Run against ufo's suite | ${rng(R.mutants)} | ${rng(L.evaluated)} |`);
    expect(row('Survived the suite')).toBe(`| Survived the suite | ${rng(R.gaps)} (9 survived, 2 no coverage) | ${rng(L.survived)} |`);
    expect(row('Judged equivalent')).toBe(`| Judged equivalent | ${rng(R.equivalent)} | ${rng(L.equivalent)} |`);
    expect(row('Confirmed suite gaps')).toBe(`| Confirmed suite gaps | ${rng(R.confirmedGap)} | ${rng(L.confirmedGap)} |`);
    expect(row('Confirmed gaps on a line')).toBe(`| Confirmed gaps on a line where Stryker shows none | - | ${rng(L.newGapMutantsSameLine)} mutants, on ${rng(L.newGapLinesSameLine)} lines |`);
    expect(L.invalid.max + L.duplicateInRun.max + L.unconfirmed.max).toBe(0);
  });

  it('has the union across the L runs', () => {
    const u = summary.arms.L.union;
    expect(u.confirmedGapMutants).toBe(10);
    expect(u.newGapMutantsSameLine).toBe(8);
    expect(u.newGapLinesSameLine).toEqual(['57-57', '61-61', '102-102', '109-109']);
    expect(u.newGapFunctionsOnly).toEqual(['encodeQueryItem']);
    expect(u.ruleBasedGapLinesHit).toEqual(['62-64']);
    expect(u.ruleBasedGapLinesMissed).toEqual(['48', '53']);
    for (const p of summary.arms.L.perRun) expect(p.newGapMutantsSameLine).toBeGreaterThan(0);
  });

  it('has 8 distinct equivalent mutants, and the total cost', () => {
    const { source } = ruleBased();
    const distinct = new Set<string>();
    let cost = 0;
    for (const r of runs.filter((x) => /^[RL]-/.test(x))) {
      cost += read(r, 'summary.json').totalCostUsd;
      for (const m of read(r, 'mutants.json') as (Mutant & { replacement?: string })[]) {
        if (m.judge?.verdict !== 'judged-equivalent') continue;
        distinct.add(r.startsWith('L-') ? norm(applyEdit(source, m).text) : `rb:${m.lines.join('-')}:${m.replacement}`);
      }
    }
    expect(distinct.size).toBe(8);
    expect(Math.round(cost * 100) / 100).toBe(0.51);
  });
});

describe('chapter 8: the CI timings in the README', () => {
  const ci = (f: string) => JSON.parse(readFileSync(join('results', 'ch8-ci', f), 'utf8'));
  const stryker = [1, 2, 3, 4, 5].map((n) => ci(`stryker-run-${n}.json`));
  it('has 5 Stryker runs that agree on the result', () => {
    expect(stryker.map((r) => [r.mutants, r.survived, r.noCoverage, r.score])).toEqual(Array(5).fill([78, 9, 2, 85.9]));
    expect(stryker.map((r) => r.seconds)).toEqual([14, 11, 10, 9, 11]);
    expect(new Set(stryker.map((r) => r.runner.cpu)).size).toBe(5);
    expect(section).toContain('took 9-14 s (median 11)');
  });
  it('has the recheck with no changed status', () => {
    const r = ci('recheck.json');
    expect([r.mutants, r.changed, r.secondsPerMutant, r.baselineSuiteSeconds]).toEqual([140, [], { min: 1.067, median: 1.103, max: 3.076 }, 1.392]);
    expect(section).toContain('1.067-3.076 s each (median 1.103)');
    expect(section).toContain('run [50504678980]');
  });
});
