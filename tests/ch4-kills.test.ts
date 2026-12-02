import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = 'results/ch4-kills';
const summary = JSON.parse(readFileSync(`${dir}/summary.json`, 'utf8'));
const report = JSON.parse(readFileSync(`${dir}/mutation.json`, 'utf8'));
// measure:ch4 rewrites env.json with that run's times; the post quotes the committed ones
const env = JSON.parse(execFileSync('git', ['show', `HEAD:${dir}/env.json`], { encoding: 'utf8' }));

describe('chapter 4: the numbers in the post', () => {
  it('pins the subject and the suites', () => {
    expect(summary.subject).toEqual({ repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' });
    expect(summary.tests).toEqual({ total: 520, ufo: 489, added: 31 });
  });

  it('gives the same score on both runs', () => {
    expect(summary.runs).toBe(2);
    expect(summary.runScores).toEqual([88.72, 88.72]);
  });

  it('has the before and after counts', () => {
    expect(summary.before).toMatchObject({ total: 1011, killed: 823, timeout: 12, survived: 112, noCoverage: 64, score: 82.59, coveredScore: 88.17 });
    expect(summary.after).toMatchObject({ total: 1011, killed: 881, timeout: 16, survived: 59, noCoverage: 55, score: 88.72, coveredScore: 93.83 });
  });

  it('detects 62 more mutants with 31 tests, each killing at least one', () => {
    expect(summary.newlyDetected).toBe(62);
    expect(summary.newlyDetectedByStatus).toEqual({ Killed: 62 });
    expect(summary.unattributed).toEqual([]);
    expect(summary.perTest).toHaveLength(31);
    const kills = summary.perTest.map((t: { kills: string[] }) => t.kills.length);
    expect([Math.min(...kills), Math.max(...kills)]).toEqual([1, 8]);
  });

  it('moves 4 punycode mutants from Killed to Timeout', () => {
    expect(summary.killedToTimeout.map((m: { id: string; file: string }) => `${m.id} ${m.file}`)).toEqual([
      '323 src/punycode.ts',
      '325 src/punycode.ts',
      '359 src/punycode.ts',
      '369 src/punycode.ts',
    ]);
  });

  it('accepts 67 undetected mutants and leaves 47 in punycode out of scope', () => {
    expect(summary.accepted).toEqual({ deprecated: 22, equivalent: 22, 'low value': 23 });
    expect(summary.outOfScope).toMatchObject({ file: 'src/punycode.ts', undetected: 47 });
  });

  it('took its times from a CI runner', () => {
    expect(env.os).toMatch(/^Linux .*azure/);
    expect(env.runs.map((r: { seconds: number }) => r.seconds)).toEqual([407, 395]);
  });
});

describe('chapter 4: the summary matches the raw report', () => {
  it('counts the same statuses as mutation.json', () => {
    const statuses: Record<string, number> = {};
    for (const file of Object.values<{ mutants: { status: string }[] }>(report.files))
      for (const m of file.mutants) statuses[m.status] = (statuses[m.status] ?? 0) + 1;
    expect(statuses).toEqual({ Killed: 881, Timeout: 16, Survived: 59, NoCoverage: 55 });
  });

  it('has 114 undetected mutants: 67 accepted plus 47 in punycode', () => {
    const undetected = Object.entries<{ mutants: { id: string; status: string }[] }>(report.files).flatMap(([file, f]) =>
      f.mutants.filter((m) => m.status === 'Survived' || m.status === 'NoCoverage').map((m) => ({ file, id: m.id })),
    );
    const accepted = summary.groups.flatMap((g: { ids: string[] }) => g.ids).sort();
    expect(undetected.filter((m) => m.file !== 'subject/src/punycode.ts').map((m) => m.id).sort()).toEqual(accepted);
    expect(undetected.filter((m) => m.file === 'subject/src/punycode.ts')).toHaveLength(47);
  });
});
