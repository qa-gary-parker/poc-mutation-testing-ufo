import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = 'results/ch5-ci';
const summary = JSON.parse(readFileSync(`${dir}/summary.json`, 'utf8'));
const readme = readFileSync('README.md', 'utf8');
const section = readme.slice(readme.indexOf('## Chapter 5'), readme.indexOf('## Run it again'));
const runs = ['run-1', 'run-2', 'run-3'];
const modes = ['full', 'incremental', 'changed-files', 'full-changed'];
const read = (run: string, mode: string) => JSON.parse(readFileSync(`${dir}/runs/${run}/${mode}/run.json`, 'utf8'));
const detected = (status: string) => status === 'Killed' || status === 'Timeout';

describe('chapter 5: the numbers in the post', () => {
  it('pins the subject, tools and runs', () => {
    expect(summary.subject).toEqual({ repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' });
    expect(summary.tools).toEqual({ node: 'v24.14.1', vitest: '4.1.5', stryker: '10.1.1' });
    expect(summary.runsPerMode).toBe(3);
    expect(summary.runner.map((r: { cpu: string }) => r.cpu)).toEqual([
      'AMD EPYC 9V45 96-Core Processor x 4',
      'AMD EPYC 9V74 80-Core Processor x 4',
      'AMD EPYC 7763 64-Core Processor x 4',
    ]);
  });

  it('has the time ranges for each mode', () => {
    const range = (m: string) => [summary.modes[m].secondsMin, summary.modes[m].secondsMax];
    expect(range('full')).toEqual([70.5, 107.4]);
    expect(range('incremental')).toEqual([4.5, 6.8]);
    expect(range('changed-files')).toEqual([8.7, 13]);
    expect(range('full-changed')).toEqual([69.2, 109]);
  });

  it('has the same-runner ratios', () => {
    expect(summary.speedup.incrementalVsFull).toEqual({ perRun: [15.67, 16.17, 15.79], min: 15.67, max: 16.17 });
    expect(summary.speedup.changedFilesVsFull).toEqual({ perRun: [8.1, 8.17, 8.26], min: 8.1, max: 8.26 });
  });

  it('recomputes every summary value from the run.json files', () => {
    for (const mode of modes) {
      const fromRuns = runs.map((run) => {
        const r = read(run, mode);
        return { run, seconds: Math.round(r.ms / 100) / 10, total: r.counts.total, tested: r.tested, reused: r.reused, score: r.counts.score };
      });
      expect(summary.modes[mode].runs).toEqual(fromRuns);
    }
    const seconds = (run: string, mode: string) => Math.round(read(run, mode).ms / 100) / 10;
    const ratio = (mode: string) => runs.map((run) => Math.round((100 * seconds(run, 'full')) / seconds(run, mode)) / 100);
    expect(summary.speedup.incrementalVsFull.perRun).toEqual(ratio('incremental'));
    expect(summary.speedup.changedFilesVsFull.perRun).toEqual(ratio('changed-files'));
  });

  it('tests 7 mutants and reuses 1004 in every incremental run', () => {
    for (const run of runs) {
      const r = read(run, 'incremental');
      expect([r.tested, r.reused, r.counts.total, r.counts.score]).toEqual([7, 1004, 1011, 82.59]);
    }
  });

  it('scores changed files on query.ts only: 78 mutants, 85.9%', () => {
    for (const run of runs) {
      const r = read(run, 'changed-files');
      expect([r.counts.total, r.tested, r.reused, r.counts.score]).toEqual([78, 78, 0, 85.9]);
    }
  });

  it('gives incremental the same verdict as a full run for every mutant', () => {
    for (const run of runs) {
      const inc = read(run, 'incremental').statuses;
      const full = read(run, 'full-changed').statuses;
      expect(Object.keys(inc)).toHaveLength(1011);
      expect(Object.keys(full).filter((id) => detected(inc[id]) !== detected(full[id]))).toEqual([]);
    }
    expect(summary.incrementalVsFull.differingMutants.map((d: { mutants: number }) => d.mutants)).toEqual([0, 0, 0]);
  });

  it('quotes the same numbers in the README', () => {
    for (const row of [
      '| full | 70.5-107.4 s | 1011 | 0 | 82.59% |',
      '| incremental | 4.5-6.8 s | 7 | 1004 | 82.59% |',
      '| changed files | 8.7-13 s | 78 | 0 | 85.9% |',
      '15.67-16.17 times faster than full',
      '8.1-8.26 times faster',
      'AMD EPYC 9V45, 9V74, 7763',
      'for `query.ts` only (78 mutants)',
    ]) expect(section).toContain(row);
  });
});

describe('chapter 5: the gate and the workflow runs', () => {
  const log = (name: string) => readFileSync(`results/ch5-workflow/${name}.log`, 'utf8');
  const ids = Object.fromEntries(
    JSON.parse(readFileSync('results/ch5-workflow/runs.json', 'utf8')).map((r: { name: string; databaseId: number }) => [r.name, r.databaseId]),
  );

  it('fails the build with break at 90', () => {
    expect(readFileSync('results/ch5-gate/exit-code.txt', 'utf8').trim()).toBe('1');
    expect(readFileSync('results/ch5-gate/stryker.txt', 'utf8')).toContain(
      'Final mutation score 82.99 under breaking threshold 90, setting exit code to 1 (failure).',
    );
  });

  it('saves the baseline on main, and the PR restores that key', () => {
    const key = `stryker-incremental-${ids.baseline}`;
    expect(log('baseline')).toContain(`Cache saved with key: ${key}`);
    expect(log('pr-warm')).toContain(`Cache restored from key: ${key}`);
  });

  it('reuses 1004 of 1011 on the warm PR and passes both steps', () => {
    const pr = log('pr-warm');
    for (const line of [
      '1004 of 1011 mutant result(s) are reused.',
      'Final mutation score of 82.59 is greater than or equal to break threshold 80',
      'Instrumented 1 source file(s) with 78 mutant(s)',
      'Final mutation score of 85.90 is greater than or equal to break threshold 80',
    ]) expect(pr).toContain(line);
  });

  it('runs all 1011 mutants on the cold PR', () => {
    const pr = log('pr-cold');
    for (const line of [
      'Cache not found for input keys: stryker-incremental-none, stryker-incremental-',
      'No incremental result file found at reports/ch5/stryker-incremental.json',
      'Instrumented 6 source file(s) with 1011 mutant(s)',
    ]) expect(pr).toContain(line);
  });
});
