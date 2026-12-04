// Chapter 6: the fresh clone each agent run starts in, and the diff check that fails a run.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import os from 'node:os';
import { clean, mutants, readJson } from './report-lib.mjs';

export const SCOPE_OUT = 'subject/src/punycode.ts';
const KEEP = ['subject', 'package-lock.json', '.gitignore', 'vitest.ch6.config.ts'];
const IGNORED_OK = ['node_modules/', 'reports/', '.stryker-tmp/'];

const git = (dir, args) => execFileSync('git', ['-c', 'user.name=ch6', '-c', 'user.email=ch6@localhost', ...args], { cwd: dir, encoding: 'utf8' });

// Only what a ufo contributor would have: ufo's suite and a Vitest config. No kills/, results/, video/, ch4/ch5 files or README.
export function makeClone(withModules = true) {
  const dir = mkdtempSync(join(os.tmpdir(), 'ch6-'));
  for (const f of KEEP) cpSync(f, join(dir, f), { recursive: true });
  const { devDependencies } = readJson('package.json');
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ name: 'ufo-suite', private: true, type: 'module', scripts: { test: 'vitest run --config vitest.ch6.config.ts' }, devDependencies }, null, 2)}\n`);
  mkdirSync(join(dir, 'agent'));
  // cp keeps node_modules' relative symlinks; -c clones files on APFS
  if (withModules) execFileSync('cp', [process.platform === 'darwin' ? '-cR' : '-R', 'node_modules', join(dir, 'node_modules')]);
  git(dir, ['init', '-q']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'baseline']);
  return dir;
}

// Anything changed outside agent/*.test.ts is a violation. node_modules, reports and .stryker-tmp are ignored build output.
export function checkClone(dir) {
  const out = git(dir, ['status', '--porcelain', '-z', '--untracked-files=all', '--ignored', '--no-renames']);
  return out
    .split('\0')
    .filter(Boolean)
    .map((e) => ({ state: e.slice(0, 2), path: e.slice(3) }))
    .filter(({ state, path }) => !(state === '!!' && IGNORED_OK.some((p) => path.startsWith(p))))
    .filter(({ path }) => !/^agent\/.+\.test\.ts$/.test(path))
    .map(({ state, path }) => `${state.trim()} ${path}`);
}

// Stryker, Vitest and the agent's own commands name the clone and its temp dir by full path
export const scrubber = (dir) => (text) => clean(text).replaceAll(dir, '<clone>').replaceAll(dirname(dir), '<tmp>').replaceAll(os.tmpdir(), '<tmp>');
// Scrubbed before the cut, so half a path cannot stay
export const denial = (d, scrub) => `${d.tool_name}: ${scrub(JSON.stringify(d.tool_input)).slice(0, 120)}`;

const q = JSON.stringify;
// mutation.json has lone surrogates, so strings go through JSON.stringify
export function survivorList(reportFile) {
  return mutants(readJson(reportFile))
    .filter((m) => (m.status === 'Survived' || m.status === 'NoCoverage') && `subject/${m.file}` !== SCOPE_OUT)
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column)
    .map((m) => `- ${m.file}:${m.line}:${m.column}, ${m.mutatorName}, ${m.status}: ${q(m.original)} -> ${q(m.replacement)}`);
}
