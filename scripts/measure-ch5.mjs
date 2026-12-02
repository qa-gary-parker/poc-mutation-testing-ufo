// Chapter 5. `run <label>` times three Stryker modes on this machine and writes results/ch5-ci/runs/<label>/.
// Without arguments it turns every runs/<label>/ (one per runner, downloaded from the CI artifacts) into summary.json and summary.md.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import { counts, mutants, pkg, readJson, run } from './report-lib.mjs';

const OUT = join('results', 'ch5-ci');
const RUNS = join(OUT, 'runs');
const REPORT = join('reports', 'ch5');
const CONFIG = 'stryker.ch5.config.mjs';
const SUBJECT = { repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' };
const CHANGE = { file: 'subject/src/query.ts', from: 's.length < 2', to: 's.length <= 1' };
const MODES = ['full', 'incremental', 'changed-files', 'full-changed'];

const detected = (m) => m.status === 'Killed' || m.status === 'Timeout';
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const mode = (name, extra) => ({ name, args: ['stryker', 'run', CONFIG, ...extra] });

if (process.argv[2] === 'run') {
  const label = process.argv[3];
  if (!label) throw new Error('usage: measure-ch5.mjs run <label>');
  const dir = join(RUNS, label);
  rmSync(dir, { recursive: true, force: true });
  rmSync(REPORT, { recursive: true, force: true });

  const source = readFileSync(CHANGE.file, 'utf8');
  if (source.split(CHANGE.from).length !== 2) throw new Error(`${CHANGE.file} must contain "${CHANGE.from}" exactly once`);
  const steps = [
    { ...mode('full', ['--incremental', '--force']), change: false },
    { ...mode('incremental', ['--incremental']), change: true },
    { ...mode('changed-files', ['--mutate', CHANGE.file]), change: true },
    { ...mode('full-changed', ['--incremental', '--force']), change: true },
  ];

  try {
    for (const step of steps) {
      writeFileSync(CHANGE.file, step.change ? source.replace(CHANGE.from, CHANGE.to) : source);
      mkdirSync(join(dir, step.name), { recursive: true });
      const start = performance.now();
      const result = run('npx', step.args);
      const ms = Math.round(performance.now() - start);
      writeFileSync(join(dir, step.name, 'stryker.txt'), result.out);
      if (result.exitCode !== 0) throw new Error(`${step.name}: Stryker exited ${result.exitCode}, see ${dir}/${step.name}/stryker.txt`);
      const list = mutants(readJson(join(REPORT, 'mutation.json')));
      const reused = Number(result.out.match(/Result:\s+(\d+) of \d+ mutant result/)?.[1] ?? 0);
      writeFileSync(join(dir, step.name, 'run.json'), `${JSON.stringify({
        mode: step.name,
        ms,
        exitCode: result.exitCode,
        counts: counts(list),
        reused,
        tested: list.length - reused,
        statuses: Object.fromEntries(list.map((m) => [m.id, m.status])),
      })}\n`);
    }
  } finally {
    writeFileSync(CHANGE.file, source);
  }

  writeFileSync(join(dir, 'env.json'), `${JSON.stringify({
    date: new Date().toISOString().slice(0, 10),
    node: process.version,
    os: `${os.type()} ${os.release()} ${os.arch()}`,
    cpu: `${os.cpus()[0]?.model} x ${os.cpus().length}`,
    vitest: pkg('vitest'),
    '@stryker-mutator/core': pkg('@stryker-mutator/core'),
    '@stryker-mutator/vitest-runner': pkg('@stryker-mutator/vitest-runner'),
    subject: SUBJECT,
    change: CHANGE,
  }, null, 2)}\n`);
  process.exit(0);
}

const labels = readdirSync(RUNS).sort();
if (!labels.length) throw new Error(`no runs in ${RUNS}`);
const read = (label, name) => readJson(join(RUNS, label, name, 'run.json'));
const envs = labels.map((l) => ({ label: l, ...readJson(join(RUNS, l, 'env.json')) }));
const pins = (e) => JSON.stringify([e.subject, e.change, e.vitest, e['@stryker-mutator/core'], e.node]);
if (new Set(envs.map(pins)).size !== 1) throw new Error('the runs do not share subject, change and tool versions');

const modes = Object.fromEntries(MODES.map((name) => {
  const runs = labels.map((label) => {
    const r = read(label, name);
    return { run: label, seconds: Math.round(r.ms / 100) / 10, total: r.counts.total, tested: r.tested, reused: r.reused, score: r.counts.score };
  });
  const seconds = runs.map((r) => r.seconds);
  return [name, { runs, secondsMin: Math.min(...seconds), secondsMedian: median(seconds), secondsMax: Math.max(...seconds) }];
}));

// Incremental must give the same verdict as a full run on the changed tree
const disagree = labels.map((label) => {
  const inc = read(label, 'incremental').statuses;
  const full = read(label, 'full-changed').statuses;
  return { run: label, mutants: Object.keys(full).filter((id) => detected({ status: inc[id] }) !== detected({ status: full[id] })).length };
});

// Same-machine ratio per run: the runners have different CPUs, so cross-runner medians are not comparable
const speedup = (name) => {
  const perRun = labels.map((_, i) => Math.round((100 * modes.full.runs[i].seconds) / modes[name].runs[i].seconds) / 100);
  return { perRun, min: Math.min(...perRun), max: Math.max(...perRun) };
};

const summary = {
  subject: SUBJECT,
  change: CHANGE,
  runner: envs.map(({ label, os, cpu }) => ({ run: label, os, cpu })),
  tools: { node: envs[0].node, vitest: envs[0].vitest, stryker: envs[0]['@stryker-mutator/core'] },
  runsPerMode: labels.length,
  modes,
  incrementalVsFull: { differingMutants: disagree },
  speedup: { incrementalVsFull: speedup('incremental'), changedFilesVsFull: speedup('changed-files') },
};
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const range = (m) => `${m.secondsMin}-${m.secondsMax} s (median ${m.secondsMedian} s)`;
const last = (name) => modes[name].runs[0];
writeFileSync(join(OUT, 'summary.md'), [
  '# Chapter 5: mutation testing in CI',
  '',
  `StrykerJS ${summary.tools.stryker}, Vitest ${summary.tools.vitest}, Node ${summary.tools.node} on [${SUBJECT.repo}](https://github.com/${SUBJECT.repo}) at \`${SUBJECT.sha.slice(0, 7)}\`. ${labels.length} runs per mode, one per GitHub-hosted runner. Each run does the four modes in order on the same machine.`,
  '',
  `The change: \`${CHANGE.file}\`, \`${CHANGE.from}\` becomes \`${CHANGE.to}\`. Same behaviour, so the suite stays green.`,
  '',
  '| Mode | Wall time | Mutants tested | Mutants reused | Score |',
  '|---|---|---|---|---|',
  ...MODES.map((name) => `| ${name} | ${range(modes[name])} | ${last(name).tested} | ${last(name).reused} | ${last(name).score}% |`),
  '',
  `Full time divided by incremental time on the same runner: ${summary.speedup.incrementalVsFull.min}-${summary.speedup.incrementalVsFull.max}x. Full divided by changed-files: ${summary.speedup.changedFilesVsFull.min}-${summary.speedup.changedFilesVsFull.max}x.`,
  '',
  `Incremental and full-changed disagree on ${disagree.map((d) => d.mutants).join(', ')} mutants (one entry per run).`,
  '',
].join('\n'));
console.log(MODES.map((n) => `${n}: ${range(modes[n])}`).join('\n'));
