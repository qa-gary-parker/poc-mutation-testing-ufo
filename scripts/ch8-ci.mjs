// Chapter 8, for CI: `recheck` reruns every committed L mutant against ufo's suite and fails on a status that changed;
// `stryker <label>` times one full arm R run. Both write to ci-out/, the source of every time figure in the post.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { counts, pkg, readJson, run } from './report-lib.mjs';
import { SOURCE_FILE, applyEdit, makeEvalClone, round, ruleBased, runSuite } from './ch8-lib.mjs';

const [mode, label = 'run-1'] = process.argv.slice(2);
const OUT = 'ci-out';
mkdirSync(OUT, { recursive: true });
const runner = { node: process.version, os: `${os.type()} ${os.release()} ${os.arch()}`, cpu: `${os.cpus()[0]?.model} x ${os.cpus().length}`, vitest: pkg('vitest'), stryker: pkg('@stryker-mutator/core') };
const stats = (xs) => { const s = [...xs].sort((a, b) => a - b); return { min: round(s[0], 3), median: round(s[Math.floor(s.length / 2)], 3), max: round(s.at(-1), 3) }; };

if (mode === 'recheck') {
  const { source } = ruleBased();
  const clone = makeEvalClone();
  const seconds = [];
  const changed = [];
  const baseline = runSuite(clone, source);
  if (baseline.status !== 'Survived') throw new Error(`the unmutated suite does not pass: ${baseline.status}`);
  for (const dir of readdirSync(join('results', 'ch8-llm')).filter((d) => d.startsWith('L-')).sort()) {
    for (const m of readJson(join('results', 'ch8-llm', dir, 'mutants.json')).filter((x) => x.class === 'evaluated')) {
      const res = runSuite(clone, applyEdit(source, m).text);
      seconds.push(res.seconds);
      if (res.status !== m.status) changed.push(`${m.id}: committed ${m.status}, now ${res.status}`);
    }
  }
  rmSync(clone, { recursive: true, force: true });
  writeFileSync(join(OUT, 'recheck.json'), `${JSON.stringify({ runner, mutants: seconds.length, changed, secondsPerMutant: stats(seconds), baselineSuiteSeconds: round(baseline.seconds, 3) }, null, 2)}\n`);
  if (changed.length) { console.error(changed.join('\n')); process.exit(1); }
  console.log(`${seconds.length} mutants, statuses unchanged, ${stats(seconds).median} s each (median)`);
} else if (mode === 'stryker') {
  const res = run('npx', ['stryker', 'run', 'stryker.ch8.config.mjs']);
  if (res.exitCode !== 0) { console.error(res.out); process.exit(1); }
  const list = readJson(join('reports', 'ch8', 'mutation.json')).files[SOURCE_FILE].mutants;
  const c = counts(list);
  writeFileSync(join(OUT, `stryker-${label}.json`), `${JSON.stringify({ runner, label, seconds: res.seconds, mutants: c.total, survived: c.survived, noCoverage: c.noCoverage, score: c.score, secondsPerMutant: round(res.seconds / c.total, 3) }, null, 2)}\n`);
  console.log(`${label}: ${c.total} mutants, score ${c.score}, ${res.seconds} s`);
} else {
  throw new Error('usage: ch8-ci.mjs recheck | stryker <label>');
}
