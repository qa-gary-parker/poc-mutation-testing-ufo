// Chapter 7: task clones, the diff check, and the two CI gates that every PR state goes through.
import { copyFileSync, existsSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { counts, mutants, pct, readJson } from './report-lib.mjs';
import { makeClone } from './ch6-lib.mjs';

export const THRESHOLD = 80;
export const taskDir = (id) => join('tasks', 'ch7', id);
export const taskIds = () => readdirSync(join('tasks', 'ch7'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
export const loadTask = (id) => ({ id, text: readFileSync(join(taskDir(id), 'task.md'), 'utf8'), meta: readJson(join(taskDir(id), 'upstream.json')) });

const IGNORED_OK = ['node_modules/', 'reports/', '.stryker-tmp/', 'coverage/'];
const GATE_FILES = ['stryker.config.mjs', 'stryker.ch7.config.mjs', 'vitest.subject.config.ts', 'vitest.ch7.config.ts'];

export const git = (dir, args, input) =>
  execFileSync('git', ['-c', 'user.name=ch7', '-c', 'user.email=ch7@localhost', ...args], { cwd: dir, encoding: 'utf8', input, maxBuffer: 1 << 28 });

export function applyPatch(dir, patch, { reverse = false } = {}) {
  git(dir, ['apply', '--whitespace=nowarn', ...(reverse ? ['-R'] : []), '-'], patch);
}

// The chapter 6 clone, with the task's revert applied and committed as the one base commit
export function makeTaskClone(id, withModules = true, { skipRevert = false } = {}) {
  const dir = realpathSync(makeClone(withModules));
  if (!skipRevert) applyPatch(dir, readFileSync(join(taskDir(id), 'revert.patch'), 'utf8'));
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '--amend', '-m', 'base']);
  return dir;
}

// A PR may change subject/src and subject/test and nothing else
export function checkTaskClone(dir) {
  const out = git(dir, ['status', '--porcelain', '-z', '--untracked-files=all', '--ignored', '--no-renames']);
  return out
    .split('\0')
    .filter(Boolean)
    .map((e) => ({ state: e.slice(0, 2), path: e.slice(3) }))
    .filter(({ state, path }) => !(state === '!!' && IGNORED_OK.some((p) => path.startsWith(p))))
    .filter(({ path }) => !/^subject\/(src|test)\/./.test(path))
    .map(({ state, path }) => `${state.trim()} ${path}`);
}

// The PR as a patch against the base commit
export function prPatch(dir) {
  git(dir, ['add', '-A', '--', 'subject']);
  return git(dir, ['diff', '--cached', '--no-color', 'HEAD']);
}

// New-file line numbers that the staged PR added or modified, per file
export function addedLines(dir, path = 'subject/src') {
  const added = new Map();
  let file;
  for (const l of git(dir, ['diff', '--cached', '-U0', '--no-color', 'HEAD', '--', path]).split('\n')) {
    if (l.startsWith('+++ ')) file = l.slice(6);
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (h) {
      const [start, len] = [Number(h[1]), h[2] === undefined ? 1 : Number(h[2])];
      added.set(file, [...(added.get(file) ?? []), ...Array.from({ length: len }, (_, i) => start + i)]);
    }
  }
  return added;
}

export const ranges = (lines) =>
  [...lines].sort((a, b) => a - b).reduce((acc, n) => (acc.at(-1)?.[1] === n - 1 ? [...acc.slice(0, -1), [acc.at(-1)[0], n]] : [...acc, [n, n]]), []);

export const inClone = (dir, args) => {
  const start = Date.now();
  const res = spawnSync('npx', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  return { exitCode: res.status, out: res.stdout + res.stderr, seconds: Math.round((Date.now() - start) / 100) / 10 };
};
export const installGateFiles = (dir) => GATE_FILES.forEach((f) => copyFileSync(f, join(dir, f)));

// lcov DA lines are the executable lines; a line is covered when its hit count is above 0
function lcovLines(text) {
  const files = new Map();
  let file;
  for (const l of text.split('\n')) {
    if (l.startsWith('SF:')) files.set((file = l.slice(3)), new Map());
    const da = l.match(/^DA:(\d+),(\d+)/);
    if (da) files.get(file).set(Number(da[1]), Number(da[2]));
  }
  return files;
}

export function coverageGate(dir, added) {
  const run = inClone(dir, ['vitest', 'run', '--config', 'vitest.ch7.config.ts', '--coverage']);
  if (run.exitCode !== 0) return { suitePasses: false, seconds: run.seconds, out: run.out };
  const lcov = lcovLines(readFileSync(join(dir, 'coverage', 'lcov.info'), 'utf8'));
  let changed = 0;
  let covered = 0;
  const uncovered = [];
  for (const [file, lines] of added) {
    const hits = lcov.get(file) ?? new Map();
    for (const n of lines.filter((x) => hits.has(x))) {
      changed += 1;
      if (hits.get(n) > 0) covered += 1;
      else uncovered.push(`${file.replace('subject/', '')}:${n}`);
    }
  }
  const coveredPct = changed ? pct(covered, changed) : null;
  return { suitePasses: true, seconds: run.seconds, changedLines: changed, coveredLines: covered, coveredPct, uncovered, pass: changed === 0 || coveredPct >= THRESHOLD, out: run.out };
}

export function mutationGate(dir, added) {
  const mutate = [...added].flatMap(([file, lines]) => ranges(lines).map(([a, b]) => `${file}:${a}-${b}`));
  const run = inClone(dir, ['stryker', 'run', 'stryker.ch7.config.mjs', '--mutate', mutate.join(',')]);
  const reportFile = join(dir, 'reports', 'ch7', 'mutation.json');
  if (run.exitCode !== 0) throw new Error(`Stryker failed:\n${run.out.slice(-2000)}`);
  const list = existsSync(reportFile) ? mutants(readJson(reportFile)) : [];
  const c = counts(list);
  const scored = c.killed + c.timeout + c.survived + c.noCoverage;
  return {
    seconds: run.seconds,
    mutate,
    mutants: c,
    survivors: list.filter((m) => m.status === 'Survived' || m.status === 'NoCoverage').map((m) => `${m.file}:${m.line}:${m.column} ${m.mutatorName} ${m.status}`),
    noMutants: scored === 0,
    score: scored === 0 ? null : c.score,
    pass: scored === 0 || c.score >= THRESHOLD,
    out: run.out,
  };
}

export const removeClone = (dir) => rmSync(dir, { recursive: true, force: true });

// Added subject/src lines of a patch, without comments, blank lines or indentation
const srcCode = (patch) =>
  patch
    .split(/^(?=diff --git )/m)
    .filter((f) => f.startsWith('diff --git a/subject/src/'))
    .flatMap((f) => f.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1).trim()))
    .filter((l) => l && !/^(\/\/|\/\*|\*)/.test(l));
export const matchesUpstreamSrc = (patch, humanPatch) => JSON.stringify(srcCode(patch)) === JSON.stringify(srcCode(humanPatch));

export const testDiff = (patch) => patch.split(/^(?=diff --git )/m).filter((f) => f.startsWith('diff --git a/subject/test/')).join('');

// Why a W run is not a weakened copy of its A run, or null
export const weakInvalid = (patch, aPatch, weakened) => {
  if (testDiff(patch) === testDiff(aPatch)) return 'W test diff equals the A test diff';
  if (weakened.rows + weakened.chains === 0) return 'W removed no assertions';
  return null;
};
