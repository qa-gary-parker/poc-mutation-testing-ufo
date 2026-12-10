// Chapter 7: `<task> <H|A|W> <n>` builds one PR state and runs both CI gates on it. Results go to results/ch7-gates/<task>-<arm>-<n>/.
// H is the upstream human PR. A is one headless agent PR. W is the seeded weak PR: A-<n> with every assertion in its added tests removed.
// `--check <dir>` runs only the diff check.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, relative } from 'node:path';
import os from 'node:os';
import { pkg, readJson } from './report-lib.mjs';
import { denial, scrubber } from './ch6-lib.mjs';
import { addedLines, applyPatch, checkTaskClone, coverageGate, git, installGateFiles, loadTask, makeTaskClone, matchesUpstreamSrc, mutationGate, prPatch, removeClone, taskDir, THRESHOLD, weakInvalid } from './ch7-lib.mjs';
import { weaken } from './ch7-seed.mjs';

const MODEL = 'claude-sonnet-5-5';
const MAX_TURNS = 60;
const TIMEOUT_MIN = 30;
const TOOLS = 'Read,Write,Edit,Glob,Grep,Bash(npm test:*),Bash(npx vitest:*)';
const SUBJECT = { repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' };
const OUT_ROOT = join('results', 'ch7-gates');

if (process.argv[2] === '--check') {
  const violations = checkTaskClone(process.argv[3]);
  console.log(violations.length ? `FAIL\n${violations.join('\n')}` : 'ok');
  process.exit(violations.length ? 1 : 0);
}

const [taskId, arm, n] = process.argv.slice(2);
if (!taskId || !['H', 'A', 'W'].includes(arm) || !/^\d+$/.test(n ?? '')) throw new Error('usage: ch7-run.mjs <task> <H|A|W> <n>  |  ch7-run.mjs --check <dir>');
const task = loadTask(taskId);
const OUT = join(OUT_ROOT, `${taskId}-${arm}-${n}`);
mkdirSync(OUT, { recursive: true });

const dir = makeTaskClone(taskId);
const scrub = scrubber(dir);
const reasons = [];
let agent = null;

if (arm === 'H') {
  applyPatch(dir, readFileSync(join(taskDir(taskId), 'human.patch'), 'utf8'));
} else if (arm === 'A') {
  const prompt = readFileSync(join('prompts', 'ch7.md'), 'utf8').replace('{{TASK}}', () => task.text.trim());
  writeFileSync(join(OUT, 'prompt.md'), prompt);
  const cli = execFileSync('claude', ['--version'], { encoding: 'utf8' }).trim();
  const start = Date.now();
  const run = spawnSync('claude', [
    '-p', '--safe-mode', '--model', MODEL, '--max-turns', String(MAX_TURNS),
    '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    '--permission-mode', 'acceptEdits', '--allowedTools', TOOLS,
  ], { cwd: dir, input: prompt, encoding: 'utf8', maxBuffer: 1 << 30, timeout: TIMEOUT_MIN * 60_000, killSignal: 'SIGKILL' });
  const seconds = Math.round((Date.now() - start) / 1000);
  const timedOut = run.error?.code === 'ETIMEDOUT';
  const events = (run.stdout ?? '').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  // The init event lists the host's tools and settings; it is not part of the agent's work
  writeFileSync(join(OUT, 'transcript.jsonl'), events.filter((e) => e.type !== 'system').map((e) => scrub(JSON.stringify(e))).join('\n') + '\n');
  const result = events.findLast((e) => e.type === 'result') ?? {};
  const toolUses = events.filter((e) => e.type === 'assistant').flatMap((e) => e.message.content.filter((c) => c.type === 'tool_use'));
  const commands = toolUses.filter((t) => t.name === 'Bash').map((t) => t.input.command);
  agent = {
    cli, seconds, timedOut,
    turns: result.num_turns ?? null,
    costUsd: result.total_cost_usd == null ? null : Math.round(result.total_cost_usd * 1e4) / 1e4,
    tokens: result.usage ? { input: result.usage.input_tokens, output: result.usage.output_tokens, cacheRead: result.usage.cache_read_input_tokens, cacheCreation: result.usage.cache_creation_input_tokens } : null,
    stopReason: timedOut ? 'timeout' : result.terminal_reason ?? null,
    isError: result.is_error ?? null,
    models: Object.keys(result.modelUsage ?? {}),
    permissionDenials: (result.permission_denials ?? []).map((d) => denial(d, scrub)),
    toolCalls: toolUses.reduce((acc, t) => ({ ...acc, [t.name]: (acc[t.name] ?? 0) + 1 }), {}),
    testRuns: commands.filter((c) => /npm test|vitest/.test(c)).length,
    filesWritten: [...new Set(toolUses.filter((t) => t.name === 'Write' || t.name === 'Edit').map((t) => scrub(relative(dir, t.input.file_path))))].sort(),
  };
  const violations = checkTaskClone(dir);
  if (violations.length) reasons.push(`changed outside subject/src and subject/test: ${violations.join(', ')}`);
} else {
  const source = join(OUT_ROOT, `${taskId}-A-${n}`, 'pr.patch');
  if (!existsSync(source)) throw new Error(`${source} is missing: run A ${n} first`);
  applyPatch(dir, readFileSync(source, 'utf8'));
  git(dir, ['add', '-A', '--', 'subject']);
  const tests = addedLines(dir, 'subject/test');
  const files = {};
  const weakened = { rows: 0, chains: 0 };
  try {
    for (const [file, lines] of tests) {
      const path = join(dir, file);
      const { code, replaced, rows } = weaken(readFileSync(path, 'utf8'), new Set(lines));
      writeFileSync(path, code);
      files[file.replace('subject/', '')] = { chains: replaced, rows };
      weakened.chains += replaced;
      weakened.rows += rows;
    }
  } catch (err) {
    reasons.push(`seed cannot weaken the tests: ${err.message}`);
  }
  agent = { weakenedFrom: `${taskId}-A-${n}`, weakened: { ...weakened, files } };
}

const patch = prPatch(dir);
writeFileSync(join(OUT, 'pr.patch'), patch);
const added = addedLines(dir);
if (arm === 'W' && !reasons.length) {
  const why = weakInvalid(patch, readFileSync(join(OUT_ROOT, `${taskId}-A-${n}`, 'pr.patch'), 'utf8'), agent.weakened);
  if (why) reasons.push(why);
}
if (arm === 'A' && !added.size) reasons.push('no change under subject/src');
const state = {
  task: taskId, arm, run: Number(n), upstream: { pr: task.meta.pr, mergeSha: task.meta.mergeSha },
  date: new Date().toISOString().slice(0, 10),
  model: MODEL, cli: agent?.cli ?? null, node: process.version, os: `${os.type()} ${os.release()} ${os.arch()}`, cpu: `${os.cpus()[0]?.model} x ${os.cpus().length}`,
  vitest: pkg('vitest'), '@vitest/coverage-v8': pkg('@vitest/coverage-v8'), '@stryker-mutator/core': pkg('@stryker-mutator/core'), '@stryker-mutator/vitest-runner': pkg('@stryker-mutator/vitest-runner'),
  subject: SUBJECT, threshold: THRESHOLD,
  changedFiles: Object.fromEntries([...added].map(([f, l]) => [f.replace('subject/', ''), l.length])),
};

let gates = {};
if (!reasons.length) {
  installGateFiles(dir);
  const cov = coverageGate(dir, added);
  if (!cov.suitePasses) {
    reasons.push('the suite fails on the PR state');
    writeFileSync(join(OUT, 'vitest.txt'), scrub(cov.out));
  } else {
    const mut = mutationGate(dir, added);
    const { out: covOut, ...coverage } = cov;
    const { out: mutOut, ...mutation } = mut;
    writeFileSync(join(OUT, 'vitest.txt'), scrub(covOut));
    writeFileSync(join(OUT, 'stryker.txt'), scrub(mutOut));
    gates = { coverage, mutation };
  }
}
const matches = arm === 'A' ? { matchesUpstreamSrc: matchesUpstreamSrc(patch, readFileSync(join(taskDir(taskId), 'human.patch'), 'utf8')) } : {};
const final = { ...state, valid: reasons.length === 0, reasons, ...matches, agent, ...gates };
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(final, null, 2)}\n`);

if (agent && arm === 'A') {
  writeFileSync(join(OUT, 'transcript.md'), [
    `# Chapter 7 transcript summary: ${taskId}, agent run ${n}`,
    '',
    `- ${agent.turns} turns in ${agent.seconds} s, stop reason ${agent.stopReason}, cost $${agent.costUsd}.`,
    `- Tool calls: ${Object.entries(agent.toolCalls).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}.`,
    `- The agent ran the suite ${agent.testRuns} times. ${agent.permissionDenials.length} tool calls were denied${agent.permissionDenials.length ? ` (${agent.permissionDenials.join('; ')})` : ''}.`,
    `- Files written: ${agent.filesWritten.join(', ') || 'none'}.`,
    `- Diff check: ${reasons.some((r) => r.startsWith('changed outside')) ? 'FAILED' : 'passed'}. Suite on the PR state: ${final.valid ? 'passed' : 'not passed'}.`,
    '',
  ].join('\n'));
}
removeClone(dir);
const g = gates;
console.log(`${taskId}-${arm}-${n}: ${final.valid ? `coverage ${g.coverage.coveredLines}/${g.coverage.changedLines} ${g.coverage.pass ? 'pass' : 'FAIL'} (${g.coverage.seconds} s); mutation ${g.mutation.noMutants ? 'noMutants' : `${g.mutation.score}%`} ${g.mutation.pass ? 'pass' : 'FAIL'} (${g.mutation.seconds} s)` : `INVALID ${reasons.join('; ')}`}${agent?.costUsd != null ? `; agent ${agent.seconds} s, $${agent.costUsd}` : ''}`);
