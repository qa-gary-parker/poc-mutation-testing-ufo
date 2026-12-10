// Chapter 7: reads results/ch7-gates/<task>-<arm>-<n>/summary.json and writes the gate outcome per task and arm to summary.json and summary.md.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJson } from './report-lib.mjs';

const OUT = join('results', 'ch7-gates');
const runs = readdirSync(OUT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(OUT, d.name, 'summary.json')))
  .map((d) => readJson(join(OUT, d.name, 'summary.json')))
  .sort((a, b) => a.task.localeCompare(b.task) || a.arm.localeCompare(b.arm) || a.run - b.run);

const row = (r) => ({
  task: r.task, arm: r.arm, run: r.run, valid: r.valid, reasons: r.reasons,
  coverageGate: r.coverage && { changedLines: r.coverage.changedLines, coveredLines: r.coverage.coveredLines, coveredPct: r.coverage.coveredPct, pass: r.coverage.pass, seconds: r.coverage.seconds },
  mutationGate: r.mutation && { mutants: r.mutation.mutants, score: r.mutation.score, noMutants: r.mutation.noMutants, pass: r.mutation.pass, seconds: r.mutation.seconds },
  caught: r.valid ? !(r.coverage.pass && r.mutation.pass) : null,
  agent: r.arm === 'A' ? { seconds: r.agent.seconds, turns: r.agent.turns, costUsd: r.agent.costUsd, stopReason: r.agent.stopReason } : null,
});
const states = runs.map(row);

// "Blocked" means the PR fails the gate. For H and A that is a wrong block; for W it is a catch.
const rate = (list, gate) => ({ states: list.length, blocked: list.filter((s) => s[gate] && !s[gate].pass).length });
const arms = {};
for (const arm of [...new Set(states.map((s) => s.arm))]) {
  const mine = states.filter((s) => s.arm === arm && s.valid);
  arms[arm] = { coverageGate: rate(mine, 'coverageGate'), mutationGate: rate(mine, 'mutationGate'), noMutants: mine.filter((s) => s.mutationGate?.noMutants).length, blockedByEither: mine.filter((s) => s.caught).length };
}
const pins = (r) => ({ model: r.model, cli: r.cli, node: r.node, vitest: r.vitest, coverageV8: r['@vitest/coverage-v8'], stryker: r['@stryker-mutator/core'], subject: r.subject, threshold: r.threshold });
const agentPins = runs.find((r) => r.arm === 'A');
const summary = {
  pins: runs[0] ? { ...pins(runs[0]), cli: agentPins?.cli ?? null } : null,
  gates: { coverage: 'at least 80% of the executable lines the PR added or changed in subject/src are covered (v8)', mutation: 'Stryker mutation score at least 80 on the changed line ranges; no mutants counts as a pass' },
  arms,
  states,
};
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const cell = (s) => (s.valid ? `${s.coverageGate.coveredLines}/${s.coverageGate.changedLines} ${s.coverageGate.pass ? 'pass' : 'FAIL'} | ${s.mutationGate.noMutants ? 'noMutants' : `${s.mutationGate.score}%`} (${Object.entries(s.mutationGate.mutants).filter(([k, v]) => ['killed', 'timeout', 'survived', 'noCoverage'].includes(k) && v).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}) ${s.mutationGate.pass ? 'pass' : 'FAIL'} | ${s.coverageGate.seconds} / ${s.mutationGate.seconds}` : `invalid: ${s.reasons.join('; ')} | | `);
writeFileSync(join(OUT, 'summary.md'), [
  '# Chapter 7: CI gates on AI-written pull requests',
  '',
  summary.pins ? `Model ${summary.pins.model}, Claude Code ${summary.pins.cli}, StrykerJS ${summary.pins.stryker}, Vitest ${summary.pins.vitest} with @vitest/coverage-v8 ${summary.pins.coverageV8}, Node ${summary.pins.node}, ufo at \`${summary.pins.subject.sha.slice(0, 7)}\`. Both gates pass at ${summary.pins.threshold}.` : 'No runs.',
  '',
  '| State | Coverage gate (covered/changed) | Mutation-diff gate | Gate seconds (coverage / mutation) |',
  '|---|---|---|---|',
  ...states.map((s) => `| ${s.task} ${s.arm}-${s.run} | ${cell(s)} |`),
  '',
].join('\n'));
console.log(states.map((s) => `${s.task}-${s.arm}-${s.run}: ${s.valid ? (s.caught ? 'blocked' : 'passed') : 'invalid'}`).join('\n'));
