import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = 'results/ch3-report';
const summary = JSON.parse(readFileSync(`${dir}/summary.json`, 'utf8'));
const report = JSON.parse(readFileSync(`${dir}/mutation.json`, 'utf8'));

describe('chapter 3: the numbers in the post', () => {
  it('pins the subject', () => {
    expect(summary.subject).toEqual({ repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' });
    expect(summary.tests).toBe(489);
  });

  it('gives the same score on both runs', () => {
    expect(summary.runs).toBe(2);
    expect(summary.runScores).toEqual([82.59, 82.59]);
  });

  it('has the headline counts', () => {
    expect(summary.mutation).toEqual({
      total: 1011,
      killed: 823,
      timeout: 12,
      survived: 112,
      noCoverage: 64,
      runtimeErrors: 0,
      compileErrors: 0,
      ignored: 0,
      score: 82.59,
      coveredScore: 88.17,
    });
  });

  it('has the survivor mix by mutator', () => {
    expect(Object.entries(summary.survivedByMutator).slice(0, 5)).toEqual([
      ['ConditionalExpression', 41],
      ['StringLiteral', 19],
      ['Regex', 14],
      ['EqualityOperator', 11],
      ['LogicalOperator', 10],
    ]);
    expect(summary.noCoverageByMutator.StringLiteral).toBe(34);
  });

  it('has the per-file counts the post quotes', () => {
    expect(summary.byFile['src/punycode.ts']).toMatchObject({ total: 180, timeout: 12, survived: 28, noCoverage: 19, score: 73.89 });
    expect(summary.byFile['src/utils.ts']).toMatchObject({ total: 470, survived: 60, noCoverage: 13 });
    expect(summary.byFile['src/query.ts']).toMatchObject({ survived: 9, noCoverage: 2 });
  });

  it('has the static mutants and the Tests view', () => {
    expect(summary.static).toEqual({ total: 44, killed: 30, survived: 14 });
    expect(summary.reportTests).toBe(487);
    expect(summary.testsCoveringNoMutant).toBe(0);
  });

  it('has every timeout in punycode.ts', () => {
    expect(summary.timeouts).toHaveLength(12);
    expect(new Set(summary.timeouts.map((t: { file: string }) => t.file))).toEqual(new Set(['src/punycode.ts']));
  });

  it('has the example mutants with their status', () => {
    const byId = Object.fromEntries(summary.examples.map((e: { id: string; status: string; line: number }) => [e.id, `${e.status} line ${e.line}`]));
    expect(byId).toEqual({
      '595': 'Survived line 107',
      '397': 'Survived line 62',
      '405': 'NoCoverage line 62',
      '95': 'Survived line 78',
      '258': 'Survived line 51',
      '221': 'Timeout line 21',
    });
  });
});

describe('chapter 3: the rejected run under load', () => {
  const loaded = JSON.parse(readFileSync('results/ch3-report-under-load/differ.json', 'utf8'));

  it('turned 9 static mutants into timeouts', () => {
    expect(loaded.mutants).toHaveLength(9);
    expect(loaded.mutants.every((m: { static: boolean; run2: string }) => m.static && m.run2 === 'Timeout')).toBe(true);
    expect(loaded.mutants.map((m: { run1: string }) => m.run1).sort()).toEqual([...Array(8).fill('Survived'), 'Killed'].sort());
  });

  it('scored 82.59% then 83.38%', () => {
    const score = (n: number) => readFileSync(`results/ch3-report-under-load/stryker-${n}.txt`, 'utf8').match(/All files\s+\|\s+([\d.]+)/)?.[1];
    expect([score(1), score(2)]).toEqual(['82.59', '83.38']);
  });
});

describe('chapter 3: the summary matches the raw report', () => {
  it('counts the same statuses as mutation.json', () => {
    const statuses: Record<string, number> = {};
    for (const file of Object.values<{ mutants: { status: string }[] }>(report.files))
      for (const m of file.mutants) statuses[m.status] = (statuses[m.status] ?? 0) + 1;
    expect(statuses).toEqual({ Killed: 823, Timeout: 12, Survived: 112, NoCoverage: 64 });
  });

  it('has 6 survivors and 1 no-coverage mutant on the query.ts guard line', () => {
    const line62 = report.files['subject/src/query.ts'].mutants.filter((m: { location: { start: { line: number } } }) => m.location.start.line === 62);
    const statuses = line62.map((m: { status: string }) => m.status);
    expect(statuses.filter((s: string) => s === 'Survived')).toHaveLength(6);
    expect(statuses.filter((s: string) => s === 'NoCoverage')).toHaveLength(1);
    expect(statuses.filter((s: string) => s === 'Killed')).toHaveLength(3);
  });
});

describe('chapter 3: the test snippets and the #258 check', () => {
  const committed = JSON.parse(readFileSync(`${dir}/snippets.json`, 'utf8'));

  it('matches a fresh run of verify-snippets', () => {
    const out = join(mkdtempSync(join(tmpdir(), 'snippets-')), 'snippets.json');
    const run = spawnSync('node', ['scripts/verify-snippets.mjs', out], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual(committed);
  }, 120_000);

  it('each snippet passes on ufo and fails on its mutant', () => {
    expect(committed.snippets.map((s: { mutant: string; original: { status: string }; mutated: { status: string } }) => [s.mutant, s.original.status, s.mutated.status])).toEqual([
      ['397', 'passed', 'failed'],
      ['595', 'passed', 'failed'],
    ]);
  });

  it('#258 changes only a lone low surrogate after another character', () => {
    expect(committed.mutant258.differ).toEqual(['a\uDC00.com']);
  });
});
