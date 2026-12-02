// Shared by the measure scripts: run a command, read Stryker's mutation.json, count statuses.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';

const repo = process.cwd();
export const clean = (text) => text.replace(/\x1b\[[0-9;]*m/g, '').replaceAll(repo, '.').replaceAll(os.homedir(), '~');
export const run = (cmd, args) => {
  const start = Date.now();
  const res = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  return { exitCode: res.status, out: clean(res.stdout + res.stderr), seconds: Math.round((Date.now() - start) / 1000) };
};
export const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
export const pct = (n, d) => Math.round((10_000 * n) / d) / 100;
export const tally = (items, key) =>
  Object.fromEntries(
    Object.entries(items.reduce((acc, m) => ({ ...acc, [m[key]]: (acc[m[key]] ?? 0) + 1 }), {})).sort(
      ([a, x], [b, y]) => y - x || a.localeCompare(b),
    ),
  );

export function mutants(report) {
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

export function counts(list) {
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

export const short = (s) => {
  const flat = s.replace(/\s+/g, ' ');
  return flat.length > 80 ? `${flat.slice(0, 77)}...` : flat;
};
export const pick = (m) => ({ id: m.id, file: m.file, line: m.line, column: m.column, mutator: m.mutatorName, status: m.status, original: short(m.original), replacement: short(m.replacement) });
export const code = (s) => `\`${s.replaceAll('\n', ' ').replaceAll('`', '\\`')}\``;

export const pkg = (name) => readJson(`node_modules/${name}/package.json`).version;
