// Chapter 3: runs ufo's suite once, then Stryker twice, and writes results/ch3-report/.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

const RUNS = 2;
const OUT = join('results', 'ch3-report');
const SUBJECT = { repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' };
// Survivors the post reads. The run fails if an id no longer points at the same mutant.
const EXAMPLES = [
  { id: '595', mutator: 'ConditionalExpression', note: 'isScriptProtocol returns true for any input. Every test case expects true, so no test checks a protocol that is not a script protocol.' },
  { id: '397', mutator: 'ConditionalExpression', note: 'The __proto__ / constructor guard in parseQuery is turned off. The doc comment promises the keys are ignored; no test sends them.' },
  { id: '405', mutator: 'BlockStatement', note: 'Same line as 397. The guard body never runs in any test, so Stryker reports NoCoverage, not Survived. Same gap, different status.' },
  { id: '95', mutator: 'Regex', note: 'Equivalent mutant. Without the ?, the group matches "" instead of undefined, and the destructuring default path = "" gives the same result. No test can kill it.' },
  { id: '258', mutator: 'ConditionalExpression', note: 'The surrogate-pair check in punycode.ts, mutated to true. Valid input, emoji included, gives the same output; only a lone low surrogate after another character changes it. The file is a minified copy of punycode 2.1.1.' },
  { id: '221', mutator: 'BlockStatement', note: 'Not a survivor: a timeout. Emptying the loop body leaves n unchanged, so the loop never ends. Stryker counts a timeout as detected.' },
];

const repo = process.cwd();
const clean = (text) => text.replace(/\x1b\[[0-9;]*m/g, '').replaceAll(repo, '.').replaceAll(os.homedir(), '~');
const run = (cmd, args) => {
  const start = Date.now();
  const res = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  return { exitCode: res.status, out: clean(res.stdout + res.stderr), seconds: Math.round((Date.now() - start) / 1000) };
};
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const pct = (n, d) => Math.round((10_000 * n) / d) / 100;
const tally = (items, key) =>
  Object.fromEntries(
    Object.entries(items.reduce((acc, m) => ({ ...acc, [m[key]]: (acc[m[key]] ?? 0) + 1 }), {})).sort(
      ([a, x], [b, y]) => y - x || a.localeCompare(b),
    ),
  );

function mutants(report) {
  return Object.entries(report.files).flatMap(([file, { source, mutants }]) => {
    const lines = source.split('\n');
    return mutants.map((m) => {
      const { start, end } = m.location;
      const original =
        start.line === end.line
          ? lines[start.line - 1].slice(start.column - 1, end.column - 1)
          : [lines[start.line - 1].slice(start.column - 1), ...lines.slice(start.line, end.line - 1), lines[end.line - 1].slice(0, end.column - 1)].join('\n');
      return { ...m, file: file.replace('subject/', ''), line: start.line, column: start.column, original };
    });
  });
}

function counts(list) {
  const count = (status) => list.filter((m) => m.status === status).length;
  const c = {
    total: list.length,
    killed: count('Killed'),
    timeout: count('Timeout'),
    survived: count('Survived'),
    noCoverage: count('NoCoverage'),
    runtimeErrors: count('RuntimeError'),
    compileErrors: count('CompileError'),
    ignored: count('Ignored'),
  };
  const detected = c.killed + c.timeout;
  return { ...c, score: pct(detected, detected + c.survived + c.noCoverage), coveredScore: pct(detected, detected + c.survived) };
}

// The HTML report's Tests view. Stryker stops at the first failing test per mutant,
// so which covering test gets the kill can change between runs.
function testStates(report) {
  const list = Object.values(report.files).flatMap((f) => f.mutants);
  const ids = Object.values(report.testFiles).flatMap((f) => f.tests.map((t) => t.id));
  const killing = new Set(list.flatMap((m) => m.killedBy ?? []));
  const covering = new Set(list.flatMap((m) => m.coveredBy ?? []));
  return {
    total: ids.length,
    killing: ids.filter((id) => killing.has(id)).length,
    covering: ids.filter((id) => !killing.has(id) && covering.has(id)).length,
    notCovering: ids.filter((id) => !killing.has(id) && !covering.has(id)).length,
  };
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const test = run('npx', ['vitest', 'run', '--config', 'vitest.subject.config.ts']);
writeFileSync(join(OUT, 'test.txt'), test.out);
if (test.exitCode !== 0) throw new Error(`ufo's suite failed, see ${OUT}/test.txt`);
const tests = Number(test.out.match(/Tests\s+(\d+) passed/)?.[1]);

const statuses = [];
const perRun = [];
for (let i = 1; i <= RUNS; i++) {
  rmSync('reports', { recursive: true, force: true });
  const stryker = run('npx', ['stryker', 'run']);
  writeFileSync(join(OUT, `stryker-${i}.txt`), stryker.out);
  if (stryker.exitCode !== 0) throw new Error(`Stryker failed, see ${OUT}/stryker-${i}.txt`);
  const raw = readJson('reports/mutation/mutation.json');
  const list = mutants(raw);
  statuses.push(Object.fromEntries(list.map((m) => [m.id, m.status])));
  perRun.push({ seconds: stryker.seconds, score: counts(list).score, tests: testStates(raw) });
}
const differ = Object.keys(statuses[0]).filter((id) => statuses.some((s) => s[id] !== statuses[0][id]));
if (differ.length) throw new Error(`the ${RUNS} Stryker runs differ on mutants ${differ.join(', ')}`);

const report = readJson('reports/mutation/mutation.json');
report.projectRoot = '.';
writeFileSync(join(OUT, 'mutation.json'), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(join(OUT, 'mutation.html'), clean(readFileSync('reports/mutation/mutation.html', 'utf8')));

const all = mutants(report);
const short = (s) => {
  const flat = s.replace(/\s+/g, ' ');
  return flat.length > 80 ? `${flat.slice(0, 77)}...` : flat;
};
const pick = (m) => ({ id: m.id, file: m.file, line: m.line, column: m.column, mutator: m.mutatorName, status: m.status, original: short(m.original), replacement: short(m.replacement) });
const files = [...new Set(all.map((m) => m.file))].sort();
const statics = all.filter((m) => m.static);
const examples = EXAMPLES.map(({ id, mutator, note }) => {
  const m = all.find((x) => x.id === id);
  if (m?.mutatorName !== mutator) throw new Error(`example mutant ${id} is now ${m?.mutatorName}, expected ${mutator}`);
  return { ...pick(m), coveredBy: (m.coveredBy ?? []).length, note };
});

const summary = {
  subject: SUBJECT,
  runs: RUNS,
  runScores: perRun.map((r) => r.score),
  tests,
  mutation: counts(all),
  static: { total: statics.length, killed: statics.filter((m) => m.status === 'Killed').length, survived: statics.filter((m) => m.status === 'Survived').length },
  // Stryker keys tests by full name, so two Vitest tests with the same name are one row in the report.
  reportTests: perRun[0].tests.total,
  testsCoveringNoMutant: perRun[0].tests.notCovering,
  byFile: Object.fromEntries(files.map((f) => [f, counts(all.filter((m) => m.file === f))])),
  survivedByMutator: tally(all.filter((m) => m.status === 'Survived'), 'mutatorName'),
  noCoverageByMutator: tally(all.filter((m) => m.status === 'NoCoverage'), 'mutatorName'),
  survivedByFile: tally(all.filter((m) => m.status === 'Survived'), 'file'),
  noCoverageByFile: tally(all.filter((m) => m.status === 'NoCoverage'), 'file'),
  // Stryker's report order changes between runs; sort so summary.json is stable
  timeouts: all
    .filter((m) => m.status === 'Timeout')
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column)
    .map(pick),
  examples,
};
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const m = summary.mutation;
const code = (s) => `\`${s.replaceAll('\n', ' ').replaceAll('`', '\\`')}\``;
writeFileSync(join(OUT, 'summary.md'), [
  '# Chapter 3: reading a mutation report',
  '',
  `StrykerJS on [${SUBJECT.repo}](https://github.com/${SUBJECT.repo}) at \`${SUBJECT.sha.slice(0, 7)}\` (v${SUBJECT.version}), its own suite unchanged: ${tests} tests. Stryker ran ${RUNS} times; every mutant had the same status in both runs.`,
  '',
  '| Mutants | Killed | Timeout | Survived | No coverage | Errors | Mutation score | Score of covered code |',
  '|---|---|---|---|---|---|---|---|',
  `| ${m.total} | ${m.killed} | ${m.timeout} | ${m.survived} | ${m.noCoverage} | ${m.runtimeErrors + m.compileErrors} | ${m.score}% | ${m.coveredScore}% |`,
  '',
  `Static mutants (module-level code, every test runs against them): ${summary.static.total}, of which ${summary.static.killed} killed and ${summary.static.survived} survived.`,
  '',
  `Tests view: ${summary.reportTests} tests (Vitest runs ${tests}; Stryker keys tests by full name, so tests with the same name share a row). ${summary.testsCoveringNoMutant} tests cover no mutant. The split between "killing" and "covering" tests can change between runs: Stryker stops at the first failing test per mutant. Per run: ${perRun.map((r, i) => `run ${i + 1} ${r.tests.killing} killing / ${r.tests.covering} covering`).join(', ')}.`,
  '',
  '## By file',
  '',
  '| File | Mutants | Killed | Timeout | Survived | No coverage | Score |',
  '|---|---|---|---|---|---|---|',
  ...files.map((f) => {
    const c = summary.byFile[f];
    return `| ${f} | ${c.total} | ${c.killed} | ${c.timeout} | ${c.survived} | ${c.noCoverage} | ${c.score}% |`;
  }),
  '',
  '## Survived by mutator',
  '',
  ...Object.entries(summary.survivedByMutator).map(([k, v]) => `- ${k}: ${v}`),
  '',
  '## No coverage by mutator',
  '',
  ...Object.entries(summary.noCoverageByMutator).map(([k, v]) => `- ${k}: ${v}`),
  '',
  '## Timeouts (counted as detected)',
  '',
  ...summary.timeouts.map((t) => `- #${t.id} ${t.file}:${t.line}:${t.column}, ${t.mutator}: ${code(t.original)} -> ${code(t.replacement)}`),
  '',
  '## Mutants worth reading',
  '',
  ...examples.flatMap((e) => [
    `### #${e.id} ${e.file}:${e.line}:${e.column} (${e.mutator}, ${e.status}, covered by ${e.coveredBy} tests)`,
    '',
    `- Original: ${code(e.original)}`,
    `- Mutated: ${code(e.replacement)}`,
    `- ${e.note}`,
    '',
  ]),
].join('\n'));

const pkg = (name) => readJson(join('node_modules', name, 'package.json')).version;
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

console.log(`ufo ${SUBJECT.sha.slice(0, 7)}: ${m.total} mutants, score ${summary.runScores.join(' / ')}%, Stryker ${perRun.map((r) => r.seconds).join(' s / ')} s`);
