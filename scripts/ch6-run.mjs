// Chapter 6: `<arm> <n>` runs one headless agent in a fresh clone of the chapter 3 baseline, then scores its tests
// with Stryker and writes results/ch6-agent/<arm>-<n>/. `--check <dir>` runs only the diff check.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, relative } from 'node:path';
import os from 'node:os';
import { clean, counts, mutants, pkg, readJson } from './report-lib.mjs';
import { checkClone, makeClone, survivorList } from './ch6-lib.mjs';

const MODEL = 'claude-sonnet-5-5';
const MAX_TURNS = 60;
const TIMEOUT_MIN = 30;
const ARMS = { A: 'ch6-a.md', B: 'ch6-b.md' };
const TOOLS = 'Read,Write,Edit,Glob,Grep,Bash(npm test:*),Bash(npx vitest:*)';
const SUBJECT = { repo: 'unjs/ufo', sha: 'f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6', version: '1.6.4' };
const BASELINE = join('results', 'ch3-report', 'mutation.json');
const HUMAN = join('results', 'ch4-kills', 'summary.json');

const detected = (m) => m.status === 'Killed' || m.status === 'Timeout';

if (process.argv[2] === '--check') {
  const violations = checkClone(process.argv[3]);
  console.log(violations.length ? `FAIL\n${violations.join('\n')}` : 'ok');
  process.exit(violations.length ? 1 : 0);
}

const [arm, n] = process.argv.slice(2);
if (!ARMS[arm] || !/^\d+$/.test(n ?? '')) throw new Error('usage: ch6-run.mjs <A|B> <n>  |  ch6-run.mjs --check <dir>');
const OUT = join('results', 'ch6-agent', `${arm}-${n}`);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const prompt = readFileSync(join('prompts', ARMS[arm]), 'utf8').replace('{{MUTANTS}}', () => survivorList(BASELINE).join('\n'));
writeFileSync(join(OUT, 'prompt.md'), prompt);

const dir = realpathSync(makeClone());
const scrub = (t) => clean(t).replaceAll(dir, '<clone>');
const inClone = (args) => {
  const start = Date.now();
  const res = spawnSync('npx', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  return { exitCode: res.status, out: scrub(res.stdout + res.stderr), seconds: Math.round((Date.now() - start) / 1000) };
};

const cli = execFileSync('claude', ['--version'], { encoding: 'utf8' }).trim();
const transcript = join(dir, '..', `ch6-${arm}-${n}.jsonl`);
const start = Date.now();
const agentRun = spawnSync('claude', [
  '-p', '--safe-mode', '--model', MODEL, '--max-turns', String(MAX_TURNS),
  '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
  '--permission-mode', 'acceptEdits', '--allowedTools', TOOLS,
], { cwd: dir, input: prompt, encoding: 'utf8', maxBuffer: 1 << 30, timeout: TIMEOUT_MIN * 60_000, killSignal: 'SIGKILL' });
const agentSeconds = Math.round((Date.now() - start) / 1000);
const timedOut = agentRun.error?.code === 'ETIMEDOUT';
writeFileSync(transcript, agentRun.stdout ?? '');

const events = (agentRun.stdout ?? '').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const result = events.findLast((e) => e.type === 'result') ?? {};
const toolUses = events.filter((e) => e.type === 'assistant').flatMap((e) => e.message.content.filter((c) => c.type === 'tool_use'));
const toolCounts = toolUses.reduce((acc, t) => ({ ...acc, [t.name]: (acc[t.name] ?? 0) + 1 }), {});
const commands = toolUses.filter((t) => t.name === 'Bash').map((t) => t.input.command);
const written = [...new Set(toolUses.filter((t) => t.name === 'Write' || t.name === 'Edit').map((t) => relative(dir, t.input.file_path)))].sort();
const agent = {
  seconds: agentSeconds,
  timedOut,
  turns: result.num_turns ?? null,
  costUsd: result.total_cost_usd == null ? null : Math.round(result.total_cost_usd * 1e4) / 1e4,
  tokens: result.usage ? { input: result.usage.input_tokens, output: result.usage.output_tokens, cacheRead: result.usage.cache_read_input_tokens, cacheCreation: result.usage.cache_creation_input_tokens } : null,
  stopReason: timedOut ? 'timeout' : result.terminal_reason ?? null,
  isError: result.is_error ?? null,
  models: Object.keys(result.modelUsage ?? {}),
  permissionDenials: (result.permission_denials ?? []).map((d) => `${d.tool_name}: ${JSON.stringify(d.tool_input).slice(0, 120)}`),
  toolCalls: toolCounts,
  testRuns: commands.filter((c) => /npm test|vitest/.test(c)).length,
  strykerAttempts: commands.filter((c) => /stryker/i.test(c)).length,
};

const reasons = [];
const violations = checkClone(dir);
if (violations.length) reasons.push(`changed outside agent/*.test.ts: ${violations.join(', ')}`);
const files = existsSync(join(dir, 'agent')) ? readdirSync(join(dir, 'agent')).filter((f) => f.endsWith('.test.ts')).sort() : [];
let testsAdded = 0;
let vitestOut = '';
if (!violations.length) {
  const all = inClone(['vitest', 'run', '--config', 'vitest.ch6.config.ts']);
  vitestOut = all.out;
  if (all.exitCode !== 0) reasons.push('the suite fails on the unmutated code');
  else if (files.length) testsAdded = Number(inClone(['vitest', 'run', '--config', 'vitest.ch6.config.ts', 'agent/']).out.match(/Tests\s+(\d+) passed/)?.[1]);
}
writeFileSync(join(OUT, 'vitest.txt'), vitestOut);
for (const f of files) cpSync(join(dir, 'agent', f), join(OUT, 'agent', f));

const base = {
  arm, run: Number(n), valid: reasons.length === 0, reasons,
  date: new Date().toISOString().slice(0, 10),
  model: MODEL, cli, maxTurns: MAX_TURNS, timeoutMinutes: TIMEOUT_MIN,
  node: process.version, os: `${os.type()} ${os.release()} ${os.arch()}`, cpu: `${os.cpus()[0]?.model} x ${os.cpus().length}`,
  vitest: pkg('vitest'), '@stryker-mutator/core': pkg('@stryker-mutator/core'), '@stryker-mutator/vitest-runner': pkg('@stryker-mutator/vitest-runner'),
  subject: SUBJECT, agent, files, testsAdded,
};

let summary = base;
if (base.valid && testsAdded > 0) {
  for (const f of ['stryker.config.mjs', 'stryker.ch6.config.mjs']) cpSync(f, join(dir, f));
  const stryker = inClone(['stryker', 'run', 'stryker.ch6.config.mjs']);
  writeFileSync(join(OUT, 'stryker.txt'), stryker.out);
  if (stryker.exitCode !== 0) throw new Error(`Stryker failed, see ${OUT}/stryker.txt`);
  const report = readJson(join(dir, 'reports', 'ch6', 'mutation.json'));
  const all = mutants(report);
  const before = mutants(readJson(BASELINE));
  const beforeById = new Map(before.map((m) => [m.id, m]));
  const moved = all.filter((m) => beforeById.get(m.id)?.line !== m.line || beforeById.get(m.id)?.replacement !== m.replacement);
  if (moved.length || all.length !== before.length) throw new Error('mutant ids no longer match chapter 3');

  const numeric = (a, b) => Number(a.id) - Number(b.id);
  const newly = all.filter((m) => detected(m) && !detected(beforeById.get(m.id))).sort(numeric);
  const lost = all.filter((m) => !detected(m) && detected(beforeById.get(m.id))).sort(numeric);
  const agentTests = Object.entries(report.testFiles)
    .filter(([file]) => file.startsWith('agent/'))
    .flatMap(([file, { tests }]) => tests.map((t) => ({ ...t, file })));
  const perTest = agentTests
    .map((t) => {
      const kills = newly.filter((m) => m.killedBy?.includes(t.id));
      return { test: t.name, file: t.file, kills: kills.map((m) => m.id), only: kills.filter((m) => m.killedBy.length === 1).map((m) => m.id) };
    })
    .sort((a, b) => a.file.localeCompare(b.file) || a.test.localeCompare(b.test));
  const human = new Set(readJson(HUMAN).perTest.flatMap((t) => t.kills));
  const ids = new Set(newly.map((m) => m.id));
  const overlap = [...human].filter((id) => ids.has(id));
  summary = {
    ...base,
    testsInReport: agentTests.length,
    strykerSeconds: stryker.seconds,
    before: counts(before),
    after: counts(all),
    newlyDetected: newly.length,
    newlyInPunycode: newly.filter((m) => m.file === 'src/punycode.ts').length,
    lostDetections: lost.length,
    killsPerTest: Math.round((100 * newly.length) / testsAdded) / 100,
    zeroUnique: perTest.filter((t) => t.only.length === 0).length,
    zeroKills: perTest.filter((t) => t.kills.length === 0).length,
    unattributed: newly.filter((m) => !perTest.some((t) => t.kills.includes(m.id))).map((m) => m.id),
    humanOverlap: { humanKills: human.size, overlap: overlap.length, agentOnly: newly.length - overlap.length, humanOnly: human.size - overlap.length },
    newlyIds: newly.map((m) => m.id),
    perTest,
  };
}
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const tools = Object.entries(agent.toolCalls).map(([k, v]) => `${k} ${v}`).join(', ');
writeFileSync(join(OUT, 'transcript.md'), [
  `# Chapter 6 transcript summary: arm ${arm}, run ${n}`,
  '',
  `- ${agent.turns} turns in ${agent.seconds} s, stop reason ${agent.stopReason}, cost $${agent.costUsd}.`,
  `- Tool calls: ${tools || 'none'}.`,
  `- The agent ran the suite ${agent.testRuns} times and tried Stryker ${agent.strykerAttempts} times. ${agent.permissionDenials.length} tool calls were denied${agent.permissionDenials.length ? ` (${agent.permissionDenials.join('; ')})` : ''}.`,
  `- Files written: ${written.join(', ') || 'none'}.`,
  `- Diff check: ${violations.length ? `FAILED (${violations.join(', ')})` : 'passed'}. Suite on unmutated code: ${base.valid ? 'passed' : 'not passed'}.`,
  '',
].join('\n'));

rmSync(dir, { recursive: true, force: true });
rmSync(transcript, { force: true });
console.log(`${arm}-${n}: ${base.valid ? `${summary.newlyDetected ?? 0} newly detected by ${testsAdded} tests, score ${summary.after?.score ?? summary.before?.score ?? '-'}%` : `INVALID ${reasons.join('; ')}`}; agent ${agentSeconds} s, $${agent.costUsd}`);
