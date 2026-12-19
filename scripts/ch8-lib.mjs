// Chapter 8: applying, checking, running and judging mutants of subject/src/query.ts.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import os from 'node:os';
import { parse } from '@babel/parser';
import { rolldown } from 'rolldown';
import { clean, readJson } from './report-lib.mjs';

export const MODEL = 'claude-sonnet-5-5';
export const SOURCE_FILE = 'subject/src/query.ts';
export const BASELINE = join('results', 'ch3-report', 'mutation.json');
export const SUBJECT = { repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4', file: SOURCE_FILE };

export const norm = (text) => text.replace(/\s+/g, '');
export const gap = (status) => status === 'Survived' || status === 'NoCoverage';
export const round = (x, d = 4) => Math.round(x * 10 ** d) / 10 ** d;

export function applyEdit(src, { find, replace }) {
  if (typeof find !== 'string' || typeof replace !== 'string' || !find) return { reason: 'malformed edit' };
  const at = src.indexOf(find);
  if (at < 0) return { reason: 'find text not in the file' };
  if (src.indexOf(find, at + 1) >= 0) return { reason: 'find text appears more than once' };
  const text = src.slice(0, at) + replace + src.slice(at + find.length);
  if (text === src) return { reason: 'no change' };
  return { text };
}

export function parseError(text) {
  try {
    parse(text, { sourceType: 'module', plugins: ['typescript'] });
    return null;
  } catch (e) {
    return String(e.message).replace(/\s*\(\d+:\d+\)$/, '');
  }
}

// The original lines that differ, with their text before and after
export function diffLines(original, mutated) {
  const o = original.split('\n');
  const m = mutated.split('\n');
  let p = 0;
  while (p < o.length && p < m.length && o[p] === m[p]) p++;
  let s = 0;
  while (s < o.length - p && s < m.length - p && o[o.length - 1 - s] === m[m.length - 1 - s]) s++;
  const before = o.slice(p, o.length - s);
  const after = m.slice(p, m.length - s);
  const from = before.length ? p + 1 : Math.max(1, p);
  const to = before.length ? p + before.length : Math.min(o.length, p + 1);
  return { from, to, before: before.join('\n'), after: after.join('\n') };
}

export function functionRanges(source) {
  const ast = parse(source, { sourceType: 'module', plugins: ['typescript'] });
  return ast.program.body
    .map((n) => (n.type === 'ExportNamedDeclaration' ? n.declaration : n))
    .filter((n) => n?.type === 'FunctionDeclaration')
    .map((n) => ({ name: n.id.name, from: n.loc.start.line, to: n.loc.end.line }));
}

// The rule-based mutants as whole files, and where they survive
export function ruleBased(reportFile = BASELINE) {
  const { source, mutants } = readJson(reportFile).files[SOURCE_FILE];
  const starts = [0];
  for (const line of source.split('\n')) starts.push(starts.at(-1) + line.length + 1);
  const at = ({ line, column }) => starts[line - 1] + column - 1;
  return {
    source,
    mutants: mutants.map((m) => {
      const text = source.slice(0, at(m.location.start)) + m.replacement + source.slice(at(m.location.end));
      return { ...m, text, ...diffLines(source, text) };
    }),
  };
}

export function ask(prompt) {
  const res = spawnSync('claude', ['-p', '--safe-mode', '--model', MODEL, '--tools', '', '--output-format', 'json', '--no-session-persistence', '--max-turns', '1'], {
    cwd: os.tmpdir(), input: prompt, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 15 * 60_000, killSignal: 'SIGKILL',
  });
  let out;
  try {
    out = JSON.parse(res.stdout);
  } catch {
    throw new Error(`claude gave no JSON (exit ${res.status}): ${clean(res.stderr ?? '').slice(0, 300)}`);
  }
  if (out.is_error) throw new Error(`claude error: ${String(out.result).slice(0, 300)}`);
  return {
    text: out.result,
    seconds: Math.round(out.duration_ms / 1000),
    costUsd: out.total_cost_usd,
    tokens: { input: out.usage?.input_tokens, output: out.usage?.output_tokens, cacheRead: out.usage?.cache_read_input_tokens, cacheCreation: out.usage?.cache_creation_input_tokens },
    models: Object.keys(out.modelUsage ?? {}),
  };
}

export function parseReply(text) {
  const body = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  const open = Math.min(...['[', '{'].map((c) => (body.indexOf(c) < 0 ? Infinity : body.indexOf(c))));
  const close = Math.max(body.lastIndexOf(']'), body.lastIndexOf('}'));
  return JSON.parse(body.slice(open, close + 1));
}

export function makeEvalClone() {
  const dir = mkdtempSync(join(os.tmpdir(), 'ch8-'));
  for (const f of ['subject', 'vitest.subject.config.ts', 'package.json']) cpSync(f, join(dir, f), { recursive: true });
  execFileSync('cp', [process.platform === 'darwin' ? '-cR' : '-R', 'node_modules', join(dir, 'node_modules')]);
  return dir;
}

// Runs ufo's own suite against one version of query.ts
export function runSuite(dir, text) {
  writeFileSync(join(dir, SOURCE_FILE), text);
  const outFile = join(dir, 'suite.json');
  rmSync(outFile, { force: true });
  const start = Date.now();
  const res = spawnSync('node', ['node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.subject.config.ts', '--reporter=json', `--outputFile=${outFile}`], {
    cwd: dir, encoding: 'utf8', timeout: 120_000, killSignal: 'SIGKILL', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  const seconds = (Date.now() - start) / 1000;
  if (res.error?.code === 'ETIMEDOUT') return { status: 'Timeout', seconds };
  let json;
  try {
    json = readJson(outFile);
  } catch {
    return { status: 'RuntimeError', seconds, detail: clean(res.stderr).slice(0, 200) };
  }
  if (json.numFailedTests > 0) return { status: 'Killed', failedTests: json.numFailedTests, totalTests: json.numTotalTests, seconds };
  if (res.status !== 0) return { status: 'RuntimeError', seconds, detail: 'the suite failed to run' };
  return { status: 'Survived', totalTests: json.numTotalTests, seconds };
}

export const detected = (status) => status === 'Killed' || status === 'Timeout';

export class Witness {
  constructor() {
    this.dir = mkdtempSync(join(os.tmpdir(), 'ch8-w-'));
    this.n = 0;
  }

  async bundle(text) {
    const src = join(this.dir, `v${this.n++}`);
    mkdirSync(src);
    for (const f of readdirSync('subject/src')) cpSync(join('subject/src', f), join(src, f));
    writeFileSync(join(src, 'query.ts'), text);
    const build = await rolldown({ input: join(src, 'query.ts'), logLevel: 'silent' });
    const { output } = await build.generate({ format: 'esm' });
    const file = join(src, 'bundle.mjs');
    writeFileSync(file, output[0].code);
    return file;
  }

  run(bundle, expression) {
    const res = spawnSync('node', [join('scripts', 'ch8-witness.mjs'), bundle, expression], { encoding: 'utf8', timeout: 10_000, killSignal: 'SIGKILL' });
    if (res.error) return { error: `witness did not finish: ${res.error.code}` };
    try {
      return JSON.parse(res.stdout);
    } catch {
      return { error: 'witness crashed' };
    }
  }

  dispose() {
    rmSync(this.dir, { recursive: true, force: true });
  }
}

// One judge call, with one retry when the witness does not tell the two versions apart
export async function judge({ original, encoding, mutated, template, witness }) {
  const d = diffLines(original, mutated);
  const fill = (retry) => template.replace('{{SOURCE}}', () => original).replace('{{ENCODING}}', () => encoding).replace('{{LINES}}', `${d.from}-${d.to}`)
    .replace('{{BEFORE}}', () => d.before || '(nothing)').replace('{{AFTER}}', () => d.after || '(nothing)').replace('{{RETRY}}', () => retry);
  const [bo, bm] = [await witness.bundle(original), await witness.bundle(mutated)];
  const usage = { costUsd: 0, calls: 0, tokens: { input: 0, output: 0 } };
  let retry = '';
  let last;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const reply = ask(fill(retry));
    usage.costUsd += reply.costUsd ?? 0;
    usage.calls++;
    usage.tokens.input += reply.tokens.input ?? 0;
    usage.tokens.output += reply.tokens.output ?? 0;
    let verdict;
    try {
      verdict = parseReply(reply.text);
    } catch {
      last = { verdict: 'unparsed', reason: 'the judge reply was not JSON', witness: null };
      break;
    }
    if (verdict.equivalent === true) {
      last = { verdict: 'judged-equivalent', reason: verdict.reason, witness: null };
      break;
    }
    const w = typeof verdict.witness === 'string' ? verdict.witness : '';
    const a = w ? witness.run(bo, w) : { error: 'no witness' };
    const b = w ? witness.run(bm, w) : { error: 'no witness' };
    if (w && JSON.stringify(a) !== JSON.stringify(b)) {
      last = { verdict: 'confirmed-gap', reason: verdict.reason, witness: w, original: a, mutant: b };
      break;
    }
    last = { verdict: 'unconfirmed', reason: verdict.reason, witness: w || null, original: a, mutant: b };
    retry = `\nYour previous witness did not separate them: ${JSON.stringify(w)} gave ${JSON.stringify(a)} on the original and ${JSON.stringify(b)} on the mutant. Try a different input, or decide the mutant is equivalent.\n`;
  }
  return { ...last, attempts: usage.calls, usage };
}
