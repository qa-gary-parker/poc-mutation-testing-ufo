// Chapter 8: reads results/ch8-llm/<arm>-<n>/ and writes the ranges per arm to summary.json and summary.md.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJson } from './report-lib.mjs';
import { SOURCE_FILE, applyEdit, norm, round, ruleBased } from './ch8-lib.mjs';

const OUT = join('results', 'ch8-llm');
const dirs = readdirSync(OUT, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(OUT, d.name, 'summary.json'))).map((d) => d.name).sort();
const load = (arm) => dirs.filter((d) => d.startsWith(`${arm}-`)).map((d) => ({ summary: readJson(join(OUT, d, 'summary.json')), mutants: readJson(join(OUT, d, 'mutants.json')) }));
const R = load('R');
const L = load('L');

const range = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return { min: s[0], max: s.at(-1), median: s[Math.floor(s.length / 2)] };
};
const metric = (runs, get) => range(runs.map((r) => get(r.summary)).map((x) => round(x, 4)));

// The gaps rule-based mutants show: those the judge confirmed in a majority of the R runs
const rbKey = (m) => m.id;
const rbVotes = {};
for (const r of R) for (const m of r.mutants.filter((x) => x.judge)) (rbVotes[rbKey(m)] ??= { m, confirmed: 0 }).confirmed += m.judge.verdict === 'confirmed-gap' ? 1 : 0;
const rbConfirmed = Object.values(rbVotes).filter((v) => v.confirmed > R.length / 2).map((v) => v.m);
const rbLines = new Set(rbConfirmed.flatMap((m) => Array.from({ length: m.lines[1] - m.lines[0] + 1 }, (_, i) => m.lines[0] + i)));
const rbFunctions = new Set(rbConfirmed.flatMap((m) => m.functions));
// Runs of adjacent lines: one hole in the suite can carry many mutants
const hotLines = [...rbLines].sort((a, b) => a - b).reduce((runs, l) => (runs.length && runs.at(-1)[1] === l - 1 ? [...runs.slice(0, -1), [runs.at(-1)[0], l]] : [...runs, [l, l]]), []).map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`));
const overlaps = (range, lines) => { const [a, b] = range.split('-').map(Number); const [c, d] = lines.split('-').map(Number); return a <= d && c <= (b ?? a); };
const touchesLine = (m) => Array.from({ length: m.lines[1] - m.lines[0] + 1 }, (_, i) => m.lines[0] + i).some((l) => rbLines.has(l));
const inGapFunction = (m) => m.functions.some((f) => rbFunctions.has(f));

const { source } = ruleBased();
const confirmedL = (r) => r.mutants.filter((m) => m.judge?.verdict === 'confirmed-gap');
const newLine = (r) => confirmedL(r).filter((m) => !touchesLine(m));
const newFunction = (r) => confirmedL(r).filter((m) => !inGapFunction(m));
const distinctLines = (list) => new Set(list.map((m) => m.lines.join('-'))).size;

const union = {};
for (const r of L) for (const m of confirmedL(r)) {
  const edit = applyEdit(source, m);
  (union[norm(edit.text)] ??= { ids: [], lines: m.lines.join('-'), functions: m.functions, newLine: !touchesLine(m), newFunction: !inGapFunction(m), description: m.description }).ids.push(m.id);
}
const unionList = Object.values(union);
const rbLinesHitByL = hotLines.filter((h) => unionList.some((u) => overlaps(h, u.lines)));

const arms = {
  R: {
    runs: R.length,
    matchesChapter3: R.every((r) => r.summary.matchesChapter3),
    mutants: metric(R, (s) => s.counts.total),
    gaps: metric(R, (s) => s.gaps),
    equivalent: metric(R, (s) => s.equivalent),
    confirmedGap: metric(R, (s) => s.confirmedGap),
    unconfirmed: metric(R, (s) => s.unconfirmed),
    score: metric(R, (s) => s.counts.score),
    testsCompletedTotal: metric(R, (s) => s.testsCompletedTotal),
    mutantCostUsd: 0,
    judgeCostUsd: metric(R, (s) => s.judgeCostUsd),
    totalCostUsd: round(R.reduce((a, r) => a + r.summary.judgeCostUsd, 0)),
    confirmedGapsDistinct: rbConfirmed.length,
    confirmedGapLines: hotLines,
  },
  L: {
    runs: L.length,
    proposed: metric(L, (s) => s.proposed),
    invalid: metric(L, (s) => s.invalid),
    duplicateInRun: metric(L, (s) => s.duplicateInRun),
    duplicateOfRuleBased: metric(L, (s) => s.duplicateOfRuleBased),
    evaluated: metric(L, (s) => s.evaluated),
    killed: metric(L, (s) => s.killed),
    survived: metric(L, (s) => s.survived),
    equivalent: metric(L, (s) => s.equivalent),
    confirmedGap: metric(L, (s) => s.confirmedGap),
    unconfirmed: metric(L, (s) => s.unconfirmed),
    newGapMutantsSameLine: range(L.map((r) => newLine(r).length)),
    newGapLinesSameLine: range(L.map((r) => distinctLines(newLine(r)))),
    newGapMutantsSameFunction: range(L.map((r) => newFunction(r).length)),
    proposeCostUsd: metric(L, (s) => s.proposeCostUsd),
    judgeCostUsd: metric(L, (s) => s.judgeCostUsd),
    totalCostUsd: round(L.reduce((a, r) => a + r.summary.totalCostUsd, 0)),
    costPerEvaluatedMutantUsd: range(L.map((r) => r.summary.totalCostUsd / r.summary.evaluated)),
    costPerNewGapLineUsd: range(L.map((r) => r.summary.totalCostUsd / Math.max(1, distinctLines(newLine(r))))),
    perRun: L.map((r) => ({ run: r.summary.run, confirmedGap: r.summary.confirmedGap, newGapMutantsSameLine: newLine(r).length, newGapLinesSameLine: distinctLines(newLine(r)), newGapLines: [...new Set(newLine(r).map((m) => m.lines.join('-')))] })),
    union: {
      confirmedGapMutants: unionList.length,
      newGapMutantsSameLine: unionList.filter((u) => u.newLine).length,
      newGapLinesSameLine: [...new Set(unionList.filter((u) => u.newLine).map((u) => u.lines))].sort((a, b) => parseInt(a) - parseInt(b)),
      newGapFunctionsOnly: [...new Set(unionList.filter((u) => u.newFunction).flatMap((u) => u.functions))],
      ruleBasedGapLinesHit: rbLinesHitByL,
      ruleBasedGapLinesMissed: hotLines.filter((h) => !rbLinesHitByL.includes(h)),
    },
  },
};
const pins = (r) => ({ model: r.summary.model, cli: r.summary.cli, node: r.summary.node, vitest: r.summary.vitest, stryker: r.summary['@stryker-mutator/core'], subject: r.summary.subject });
const summary = { pins: pins(R[0]), mixedPins: new Set([...R, ...L].map((r) => JSON.stringify(pins(r)))).size > 1, arms };
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

const f = (m) => (m.min === m.max ? `${m.min}` : `${m.min}-${m.max} (median ${m.median})`);
writeFileSync(join(OUT, 'summary.md'), [
  '# Chapter 8: LLM-written mutants',
  '',
  `Model ${summary.pins.model}, Claude Code ${summary.pins.cli}, StrykerJS ${summary.pins.stryker}, Vitest ${summary.pins.vitest}, Node ${summary.pins.node}, ufo at \`${SOURCE_FILE}\` pinned \`${summary.pins.subject.sha.slice(0, 7)}\`. Cells are min-max (median) over ${R.length} runs of arm R and ${L.length} of arm L.`,
  summary.mixedPins ? '\nWarning: the runs do not share the same pins.' : '',
  '',
  '| | Arm R: Stryker rules | Arm L: LLM faults |',
  '|---|---|---|',
  `| Mutants | ${f(arms.R.mutants)} | ${f(arms.L.proposed)} proposed |`,
  `| Invalid | - | ${f(arms.L.invalid)} |`,
  `| Duplicate within the run | - | ${f(arms.L.duplicateInRun)} |`,
  `| Duplicate of a Stryker mutant | - | ${f(arms.L.duplicateOfRuleBased)} |`,
  `| Run against the suite | ${f(arms.R.mutants)} | ${f(arms.L.evaluated)} |`,
  `| Survived the suite | ${f(arms.R.gaps)} | ${f(arms.L.survived)} |`,
  `| Judged equivalent | ${f(arms.R.equivalent)} | ${f(arms.L.equivalent)} |`,
  `| Confirmed suite gaps (witness) | ${f(arms.R.confirmedGap)} | ${f(arms.L.confirmedGap)} |`,
  `| Witness did not separate them | ${f(arms.R.unconfirmed)} | ${f(arms.L.unconfirmed)} |`,
  `| Confirmed gaps where Stryker shows no gap on that line | - | ${f(arms.L.newGapMutantsSameLine)} mutants on ${f(arms.L.newGapLinesSameLine)} lines |`,
  `| Confirmed gaps in a function where Stryker shows no gap | - | ${f(arms.L.newGapMutantsSameFunction)} mutants |`,
  `| Cost (USD) | ${f(arms.R.judgeCostUsd)} judge only | ${f(arms.L.proposeCostUsd)} propose + ${f(arms.L.judgeCostUsd)} judge |`,
  '',
  `Stryker's confirmed gaps are on lines ${arms.R.confirmedGapLines.join(', ')}. Across the ${L.length} L runs: ${arms.L.union.confirmedGapMutants} distinct confirmed-gap mutants, new gap lines ${arms.L.union.newGapLinesSameLine.join(', ')}; Stryker gap lines hit: ${arms.L.union.ruleBasedGapLinesHit.join(', ') || 'none'}; missed: ${arms.L.union.ruleBasedGapLinesMissed.join(', ') || 'none'}.`,
  '',
].join('\n'));
console.log(JSON.stringify({ R: { confirmed: arms.R.confirmedGap, equivalent: arms.R.equivalent, lines: arms.R.confirmedGapLines }, L: { confirmed: arms.L.confirmedGap, newLines: arms.L.newGapLinesSameLine, union: arms.L.union } }, null, 1));
