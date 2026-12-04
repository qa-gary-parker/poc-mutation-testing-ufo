// Chapter 6: reads results/ch6-agent/<arm>-<n>/summary.json and writes the range per arm to summary.json and summary.md.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJson } from './report-lib.mjs';

const OUT = join('results', 'ch6-agent');
const ch4 = readJson(join('results', 'ch4-kills', 'summary.json'));
const human = {
  newlyDetected: ch4.newlyDetected,
  testsAdded: ch4.tests.added,
  killsPerTest: ch4.killsPerAddedTest,
  zeroUnique: ch4.perTest.filter((t) => t.only.length === 0).length,
  zeroKills: ch4.perTest.filter((t) => t.kills.length === 0).length,
  score: ch4.after.score,
};
const METRICS = [
  ['newlyDetected', 'Newly detected mutants', (r) => r.newlyDetected],
  ['testsAdded', 'Tests added', (r) => r.testsAdded],
  ['killsPerTest', 'Kills per test', (r) => r.killsPerTest],
  ['zeroUnique', 'Tests with no unique kill', (r) => r.zeroUnique],
  ['zeroKills', 'Tests with no kill at all', (r) => r.zeroKills],
  ['humanOverlap', 'Overlap with the 62 human kills', (r) => r.humanOverlap?.overlap],
  ['agentOnly', 'Detected, not in the human 62', (r) => r.humanOverlap?.agentOnly],
  ['score', 'Mutation score (%)', (r) => r.after?.score],
  ['agentSeconds', 'Agent wall time (s)', (r) => r.agent.seconds],
  ['strykerSeconds', 'Stryker time (s)', (r) => r.strykerSeconds],
  ['costUsd', 'Agent cost (USD)', (r) => r.agent.costUsd],
  ['turns', 'Agent turns', (r) => r.agent.turns],
];

const runs = readdirSync(OUT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(OUT, d.name, 'summary.json')))
  .map((d) => readJson(join(OUT, d.name, 'summary.json')))
  .sort((a, b) => a.arm.localeCompare(b.arm) || a.run - b.run);

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const round = (x) => Math.round(x * 100) / 100;
const arms = {};
for (const arm of [...new Set(runs.map((r) => r.arm))]) {
  const mine = runs.filter((r) => r.arm === arm);
  const scored = mine.filter((r) => r.valid && r.testsAdded > 0);
  arms[arm] = {
    runs: mine.length,
    valid: mine.filter((r) => r.valid).length,
    invalid: mine.filter((r) => !r.valid).map((r) => ({ run: r.run, reasons: r.reasons })),
    metrics: Object.fromEntries(METRICS.map(([key, , get]) => {
      const xs = scored.map(get).filter((x) => typeof x === 'number');
      return [key, xs.length ? { min: round(Math.min(...xs)), max: round(Math.max(...xs)), median: round(median(xs)) } : null];
    })),
    costUsd: round(mine.reduce((a, r) => a + (r.agent.costUsd ?? 0), 0)),
    perRun: mine.map((r) => ({ run: r.run, valid: r.valid, denied: r.agent.permissionDenials.length, ...Object.fromEntries(METRICS.map(([key, , get]) => [key, get(r) ?? null])) })),
  };
}
const pins = (r) => ({ model: r.model, cli: r.cli, node: r.node, vitest: r.vitest, stryker: r['@stryker-mutator/core'], subject: r.subject });
const summary = { pins: runs[0] ? pins(runs[0]) : null, mixedPins: new Set(runs.map((r) => JSON.stringify(pins(r)))).size > 1, human, arms };
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const range = (m) => (m ? `${m.min} / ${m.median} / ${m.max}` : '-');
const names = Object.keys(arms);
writeFileSync(join(OUT, 'summary.md'), [
  '# Chapter 6: agents in the loop',
  '',
  summary.pins ? `Model ${summary.pins.model}, Claude Code ${summary.pins.cli}, StrykerJS ${summary.pins.stryker}, Vitest ${summary.pins.vitest}, Node ${summary.pins.node}, ufo at \`${summary.pins.subject.sha.slice(0, 7)}\`. Cells are min / median / max over the valid runs with at least one test.` : 'No runs.',
  summary.mixedPins ? '\nWarning: the runs do not share the same pins.' : '',
  '',
  `| | ${names.map((a) => `Arm ${a}`).join(' | ')} | Human (chapter 4) |`,
  `|---|${names.map(() => '---').join('|')}|---|`,
  `| Runs (valid) | ${names.map((a) => `${arms[a].runs} (${arms[a].valid})`).join(' | ')} | 1 |`,
  ...METRICS.map(([key, label]) => `| ${label} | ${names.map((a) => range(arms[a].metrics[key])).join(' | ')} | ${human[key] ?? '-'} |`),
  `| Denied tool calls per run | ${names.map((a) => arms[a].perRun.map((r) => r.denied).join(', ')).join(' | ')} | - |`,
  `| Total agent cost (USD) | ${names.map((a) => arms[a].costUsd).join(' | ')} | - |`,
  '',
  ...names.flatMap((a) => arms[a].invalid.map((i) => `- Arm ${a} run ${i.run} is invalid: ${i.reasons.join('; ')}`)),
  '',
].join('\n'));
console.log(names.map((a) => `${a}: ${arms[a].valid}/${arms[a].runs} valid, newly detected ${range(arms[a].metrics.newlyDetected)}`).join(' | '));
