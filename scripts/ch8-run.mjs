// Chapter 8: `<R|L> <n>` runs one arm once and writes results/ch8-llm/<arm>-<n>/.
//   R: Stryker's rule-based mutants of subject/src/query.ts, then a judge on each one the suite misses.
//   L: 30 LLM-proposed faults for the same file, checked, run against ufo's suite, then a judge on each one the suite misses.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { counts, pkg, readJson, run } from './report-lib.mjs';
import { MODEL, SOURCE_FILE, SUBJECT, Witness, applyEdit, ask, detected, diffLines, functionRanges, gap, judge, makeEvalClone, norm, parseError, parseReply, round, ruleBased, runSuite } from './ch8-lib.mjs';

const COUNT = 30;
const [arm, n] = process.argv.slice(2);
if (!['R', 'L'].includes(arm) || !/^\d+$/.test(n ?? '')) throw new Error('usage: ch8-run.mjs <R|L> <n>');
const OUT = join('results', 'ch8-llm', `${arm}-${n}`);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const rb = ruleBased();
const encoding = readFileSync('subject/src/encoding.ts', 'utf8');
const judgeTemplate = readFileSync(join('prompts', 'ch8-judge.md'), 'utf8');
const witness = new Witness();
const fns = functionRanges(rb.source);
const where = (d) => ({ lines: [d.from, d.to], functions: fns.filter((f) => f.from <= d.to && f.to >= d.from).map((f) => f.name) });
const judgeUsage = { costUsd: 0, calls: 0, input: 0, output: 0 };
const judgeOne = async (mutated) => {
  const j = await judge({ original: rb.source, encoding, mutated, template: judgeTemplate, witness });
  judgeUsage.costUsd += j.usage.costUsd;
  judgeUsage.calls += j.usage.calls;
  judgeUsage.input += j.usage.tokens.input;
  judgeUsage.output += j.usage.tokens.output;
  const { usage, ...rest } = j;
  return rest;
};
const pins = {
  model: MODEL, cli: run('claude', ['--version']).out.trim(), node: process.version, os: `${os.type()} ${os.release()} ${os.arch()}`,
  vitest: pkg('vitest'), '@stryker-mutator/core': pkg('@stryker-mutator/core'), '@stryker-mutator/vitest-runner': pkg('@stryker-mutator/vitest-runner'),
};
const verdictCounts = (list) => ({
  judged: list.length,
  equivalent: list.filter((m) => m.judge.verdict === 'judged-equivalent').length,
  confirmedGap: list.filter((m) => m.judge.verdict === 'confirmed-gap').length,
  unconfirmed: list.filter((m) => m.judge.verdict === 'unconfirmed').length,
  unparsed: list.filter((m) => m.judge.verdict === 'unparsed').length,
});
const base = { arm, run: Number(n), date: new Date().toISOString().slice(0, 10), ...pins, subject: SUBJECT };
const cost = () => ({ judgeCostUsd: round(judgeUsage.costUsd), judgeCalls: judgeUsage.calls, judgeTokens: { input: judgeUsage.input, output: judgeUsage.output } });

let summary;
let list;
if (arm === 'R') {
  const res = run('npx', ['stryker', 'run', 'stryker.ch8.config.mjs']);
  writeFileSync(join(OUT, 'stryker.txt'), res.out);
  if (res.exitCode !== 0) throw new Error(`Stryker failed, see ${OUT}/stryker.txt`);
  const report = readJson(join('reports', 'ch8', 'mutation.json'));
  const mine = report.files[SOURCE_FILE].mutants;
  // ids restart when only query.ts is mutated, so a mutant is matched by where it is and what it becomes
  const keyOf = (m) => `${m.mutatorName}|${m.location.start.line}:${m.location.start.column}|${m.location.end.line}:${m.location.end.column}|${m.replacement}`;
  const byKey = new Map(rb.mutants.map((m) => [keyOf(m), m]));
  const same = mine.length === rb.mutants.length && mine.every((m) => byKey.get(keyOf(m))?.status === m.status);
  list = [];
  for (const m of mine) {
    const b = byKey.get(keyOf(m));
    const entry = { id: m.id, mutator: m.mutatorName, status: m.status, testsCompleted: m.testsCompleted ?? null, ...where(b), replacement: m.replacement };
    if (gap(m.status)) entry.judge = await judgeOne(b.text);
    list.push(entry);
  }
  const gaps = list.filter((m) => m.judge);
  summary = {
    ...base, matchesChapter3: same, counts: counts(mine.map((m) => ({ ...m }))), gaps: gaps.length, ...verdictCounts(gaps),
    testsCompletedTotal: mine.reduce((a, m) => a + (m.testsCompleted ?? 0), 0), ...cost(),
  };
} else {
  const prompt = readFileSync(join('prompts', 'ch8-propose.md'), 'utf8').replace('{{COUNT}}', String(COUNT)).replace('{{SOURCE}}', () => rb.source);
  const reply = ask(prompt);
  writeFileSync(join(OUT, 'proposals.txt'), reply.text);
  let proposals = [];
  try {
    proposals = parseReply(reply.text);
  } catch {
    // an unparsable reply counts as zero proposals
  }
  const rbByText = new Map(rb.mutants.map((m) => [norm(m.text), m]));
  const seen = new Set();
  const clone = makeEvalClone();
  list = [];
  try {
    for (const [i, p] of proposals.entries()) {
      const entry = { id: `L${n}-${i + 1}`, description: String(p.description ?? ''), find: p.find, replace: p.replace };
      list.push(entry);
      const edit = applyEdit(rb.source, p);
      const syntax = edit.text && parseError(edit.text);
      if (!edit.text || syntax) { entry.class = 'invalid'; entry.reason = edit.reason ?? `syntax error: ${syntax}`; continue; }
      Object.assign(entry, where(diffLines(rb.source, edit.text)));
      const key = norm(edit.text);
      if (seen.has(key)) { entry.class = 'duplicate-in-run'; continue; }
      seen.add(key);
      const twin = rbByText.get(key);
      if (twin) { entry.class = 'duplicate-of-rule-based'; entry.ruleBasedId = twin.id; entry.ruleBasedStatus = twin.status; continue; }
      const suite = runSuite(clone, edit.text);
      if (suite.status === 'RuntimeError') { entry.class = 'invalid'; entry.reason = `suite cannot run: ${suite.detail}`; continue; }
      entry.class = 'evaluated';
      entry.status = suite.status;
      if (suite.status === 'Killed') entry.failedTests = suite.failedTests;
      if (suite.status === 'Survived') entry.judge = await judgeOne(edit.text);
    }
  } finally {
    rmSync(clone, { recursive: true, force: true });
  }
  const evaluated = list.filter((m) => m.class === 'evaluated');
  const survivors = evaluated.filter((m) => m.status === 'Survived');
  const confirmed = survivors.filter((m) => m.judge.verdict === 'confirmed-gap');
  const dupes = list.filter((m) => m.class === 'duplicate-of-rule-based');
  const invalidReasons = list.filter((m) => m.class === 'invalid').reduce((acc, m) => { const k = m.reason.split(':')[0]; return { ...acc, [k]: (acc[k] ?? 0) + 1 }; }, {});
  const valid = evaluated.length + dupes.length + list.filter((m) => m.class === 'duplicate-in-run').length;
  summary = {
    ...base, requested: COUNT, proposed: list.length,
    invalid: list.filter((m) => m.class === 'invalid').length, invalidReasons,
    duplicateInRun: list.filter((m) => m.class === 'duplicate-in-run').length,
    duplicateOfRuleBased: dupes.length, duplicateOfRuleBasedGap: dupes.filter((m) => gap(m.ruleBasedStatus)).length,
    evaluated: evaluated.length, killed: evaluated.filter((m) => detected(m.status)).length, survived: survivors.length,
    ...verdictCounts(survivors),
    confirmedGapIds: confirmed.map((m) => m.id),
    proposeCostUsd: round(reply.costUsd), proposeTokens: reply.tokens, proposeLocalSeconds: reply.seconds,
    ...cost(),
    validMutants: valid,
  };
  summary.totalCostUsd = round(summary.proposeCostUsd + summary.judgeCostUsd);
}
summary.totalCostUsd ??= summary.judgeCostUsd;
witness.dispose();
writeFileSync(join(OUT, 'mutants.json'), `${JSON.stringify(list, null, 2)}\n`);
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`${arm}-${n}: ${JSON.stringify(Object.fromEntries(Object.entries(summary).filter(([, v]) => typeof v === 'number' || typeof v === 'boolean')))}`);
