// Chapter 4: runs ufo's suite plus kills/, then Stryker twice, and writes results/ch4-kills/.
// Compares against the chapter 3 report: same source, same mutate set, so mutant ids match.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import { clean, code, counts, mutants, pick, pkg, readJson, run, tally } from './report-lib.mjs';

const RUNS = 2;
const OUT = join('results', 'ch4-kills');
const REPORT = join('reports', 'ch4');
const BEFORE = join('results', 'ch3-report', 'mutation.json');
const SUBJECT = { repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' };
const ACCEPTED = readJson(join(OUT, 'accepted.json'));

const detected = (m) => m.status === 'Killed' || m.status === 'Timeout';
const byId = (list) => new Map(list.map((m) => [m.id, m]));

// --render rebuilds summary.json/md from the committed run outputs without running anything.
if (!process.argv.includes('--render')) {
  mkdirSync(OUT, { recursive: true });

  const test = run('npx', ['vitest', 'run', '--config', 'vitest.ch4.config.ts']);
  writeFileSync(join(OUT, 'test.txt'), test.out);
  if (test.exitCode !== 0) throw new Error(`the chapter 4 suite failed, see ${OUT}/test.txt`);

  const statuses = [];
  const perRun = [];
  for (let i = 1; i <= RUNS; i++) {
    rmSync(REPORT, { recursive: true, force: true });
    const stryker = run('npx', ['stryker', 'run', 'stryker.ch4.config.mjs']);
    writeFileSync(join(OUT, `stryker-${i}.txt`), stryker.out);
    if (stryker.exitCode !== 0) throw new Error(`Stryker failed, see ${OUT}/stryker-${i}.txt`);
    const list = mutants(readJson(join(REPORT, 'mutation.json')));
    statuses.push(Object.fromEntries(list.map((m) => [m.id, m.status])));
    perRun.push({ seconds: stryker.seconds, score: counts(list).score });
  }
  const differ = Object.keys(statuses[0]).filter((id) => statuses.some((s) => s[id] !== statuses[0][id]));
  if (differ.length) throw new Error(`the ${RUNS} Stryker runs differ on mutants ${differ.join(', ')}`);

  const raw = readJson(join(REPORT, 'mutation.json'));
  raw.projectRoot = '.';
  writeFileSync(join(OUT, 'mutation.json'), `${JSON.stringify(raw, null, 2)}\n`);
  writeFileSync(join(OUT, 'mutation.html'), clean(readFileSync(join(REPORT, 'mutation.html'), 'utf8')));

  writeFileSync(join(OUT, 'env.json'), `${JSON.stringify({
    date: new Date().toISOString().slice(0, 10),
    node: process.version,
    os: `${os.type()} ${os.release()} ${os.arch()}`,
    cpu: `${os.cpus()[0]?.model} x ${os.cpus().length}`,
    vitest: pkg('vitest'),
    '@stryker-mutator/core': pkg('@stryker-mutator/core'),
    '@stryker-mutator/vitest-runner': pkg('@stryker-mutator/vitest-runner'),
    subject: SUBJECT,
    runs: perRun,
  }, null, 2)}\n`);
}

const tests = Number(readFileSync(join(OUT, 'test.txt'), 'utf8').match(/Tests\s+(\d+) passed/)?.[1]);
const perRun = readJson(join(OUT, 'env.json')).runs;
const report = readJson(join(OUT, 'mutation.json'));

const all = mutants(report);
const before = mutants(readJson(BEFORE));
const beforeById = byId(before);
const sameMutant = (m, b) => b && b.mutatorName === m.mutatorName && b.replacement === m.replacement && b.file === m.file && b.line === m.line && b.column === m.column;
const moved = all.filter((m) => !sameMutant(m, beforeById.get(m.id)));
if (moved.length || all.length !== before.length) throw new Error(`mutant ids no longer match chapter 3: ${moved.map((m) => m.id).join(', ')}`);

const lost = all.filter((m) => !detected(m) && detected(beforeById.get(m.id)));
if (lost.length) throw new Error(`mutants detected in chapter 3 but not now: ${lost.map((m) => m.id).join(', ')}`);
// Stryker's report order changes between runs; sort so summary.json is stable
const numeric = (a, b) => Number(a.id) - Number(b.id);
const newly = all.filter((m) => detected(m) && !detected(beforeById.get(m.id))).sort(numeric);
// disableBail runs every covering test instead of stopping at the first failure, so a run can now hit the timeout
const killedToTimeout = all.filter((m) => m.status === 'Timeout' && beforeById.get(m.id).status === 'Killed').sort(numeric);

// Every added test must kill at least one mutant that ufo's suite missed.
const added = Object.entries(report.testFiles)
  .filter(([file]) => file.startsWith('kills/'))
  .flatMap(([file, { tests: list }]) => list.map((t) => ({ ...t, file })));
const perTest = added
  .map((t) => {
    const kills = newly.filter((m) => m.killedBy?.includes(t.id));
    return { test: t.name, file: t.file, kills: kills.map((m) => m.id), only: kills.filter((m) => m.killedBy.length === 1).map((m) => m.id) };
  })
  .sort((a, b) => a.file.localeCompare(b.file) || a.test.localeCompare(b.test));
const idle = perTest.filter((t) => t.kills.length === 0);
if (idle.length) throw new Error(`added tests that kill nothing new: ${idle.map((t) => t.test).join('; ')}`);
const unattributed = newly.filter((m) => !perTest.some((t) => t.kills.includes(m.id)));

// Every undetected mutant outside the out-of-scope file must be on the accepted list, and only those.
const remaining = all.filter((m) => !detected(m) && m.file !== ACCEPTED.outOfScope.file);
const acceptedIds = ACCEPTED.groups.flatMap((g) => g.ids);
const missing = remaining.filter((m) => !acceptedIds.includes(m.id)).map((m) => m.id);
const extra = acceptedIds.filter((id) => !remaining.some((m) => m.id === id));
if (missing.length || extra.length) throw new Error(`accepted.json is out of date. Not listed: ${missing.join(', ') || 'none'}. Listed but not undetected: ${extra.join(', ') || 'none'}`);
const outOfScope = all.filter((m) => !detected(m) && m.file === ACCEPTED.outOfScope.file);

const allById = byId(all);
const groups = ACCEPTED.groups.map((g) => ({ ...g, mutants: g.ids.map((id) => pick(allById.get(id))) }));

const summary = {
  subject: SUBJECT,
  runs: RUNS,
  runScores: perRun.map((r) => r.score),
  tests: { total: tests, ufo: tests - added.length, added: added.length },
  before: counts(before),
  after: counts(all),
  newlyDetected: newly.length,
  killsPerAddedTest: Math.round((100 * newly.length) / added.length) / 100,
  newlyDetectedByStatus: tally(newly, 'status'),
  unattributed: unattributed.map(pick),
  killedToTimeout: killedToTimeout.map(pick),
  perTest,
  accepted: tally(ACCEPTED.groups.flatMap((g) => g.ids.map(() => ({ class: g.class }))), 'class'),
  outOfScope: { file: ACCEPTED.outOfScope.file, undetected: outOfScope.length, reason: ACCEPTED.outOfScope.reason },
  groups,
};
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const row = (label, c) => `| ${label} | ${c.total} | ${c.killed} | ${c.timeout} | ${c.survived} | ${c.noCoverage} | ${c.score}% | ${c.coveredScore}% |`;
writeFileSync(join(OUT, 'summary.md'), [
  '# Chapter 4: killing survivors without chasing the score',
  '',
  `StrykerJS on [${SUBJECT.repo}](https://github.com/${SUBJECT.repo}) at \`${SUBJECT.sha.slice(0, 7)}\` (v${SUBJECT.version}). Before: ufo's own suite (chapter 3 report). After: the same suite plus ${added.length} tests in kills/, ${tests} tests in total. Stryker ran ${RUNS} times with every covering test (disableBail); every mutant had the same status in both runs.`,
  '',
  '| | Mutants | Killed | Timeout | Survived | No coverage | Mutation score | Score of covered code |',
  '|---|---|---|---|---|---|---|---|',
  row('Before', summary.before),
  row('After', summary.after),
  '',
  `${newly.length} mutants that ufo's suite missed are now detected: ${summary.killsPerAddedTest} per added test on average. ${acceptedIds.length} undetected mutants are accepted with a reason; ${outOfScope.length} more are in ${ACCEPTED.outOfScope.file}, out of scope.`,
  '',
  `${killedToTimeout.length} mutants went from Killed to Timeout (${killedToTimeout.map((m) => `#${m.id}`).join(', ')}): with disableBail, Stryker runs every covering test instead of stopping at the first failure, and the run hit the timeout. Both statuses count as detected.`,
  '',
  '## Mutants killed per added test',
  '',
  'Only mutants that ufo\'s suite missed. "Only this test" counts mutants no other test kills.',
  '',
  '| Test | File | Kills | Only this test |',
  '|---|---|---|---|',
  ...perTest.map((t) => `| ${t.test} | ${t.file} | ${t.kills.length} (${t.kills.map((id) => `#${id}`).join(', ')}) | ${t.only.length} |`),
  '',
  '## Accepted undetected mutants',
  '',
  ...groups.flatMap((g) => [
    `### ${g.class}: ${g.reason}`,
    '',
    ...g.mutants.map((m) => `- #${m.id} ${m.file}:${m.line}:${m.column}, ${m.mutator}, ${m.status}: ${code(m.original)} -> ${code(m.replacement)}`),
    '',
  ]),
  `## Out of scope: ${ACCEPTED.outOfScope.file}`,
  '',
  `${outOfScope.length} undetected. ${ACCEPTED.outOfScope.reason}`,
  '',
].join('\n'));

console.log(`ufo ${SUBJECT.sha.slice(0, 7)} + kills/: ${newly.length} newly detected by ${added.length} tests, score ${summary.before.score}% -> ${summary.runScores.join(' / ')}%, Stryker ${perRun.map((r) => r.seconds).join(' s / ')} s`);
