// Chapter 3: proves the post's two test snippets and the #258 claim.
// Applies mutants #397, #595 and #258 to scratch copies of subject/src, runs the snippets
// against ufo and each mutant, compares toASCII output for #258, and writes snippets.json.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = process.argv[2] ?? join('results', 'ch3-report', 'snippets.json');
const SCRATCH = join('reports', 'snippets');
const MUTANTS = {
  397: { file: 'query.ts', from: 'if (key === "__proto__" || key === "constructor") {', to: 'if (false) {' },
  595: { file: 'utils.ts', from: 'return !!protocol && PROTOCOL_SCRIPT_RE.test(protocol);', to: 'return true;' },
  258: { file: 'punycode.ts', from: 'if (r >= 55296 && r <= 56319 && o < e) {', to: 'if (true) {' },
};
const SNIPPETS = [
  { test: 'drops __proto__ and constructor keys', mutant: '397' },
  { test: 'https: is not a script protocol', mutant: '595' },
];
const PUNYCODE_INPUTS = ['münchen.de', 'i❤.ws', '😀.example', 'a😀b.com', 'a\uDC00.com', '\uD800.com', 'x\uD800'];

rmSync(SCRATCH, { recursive: true, force: true });
for (const name of ['original', ...Object.keys(MUTANTS)]) {
  const dir = join(SCRATCH, name);
  cpSync(join('subject', 'src'), dir, { recursive: true });
  const m = MUTANTS[name];
  if (!m) continue;
  const path = join(dir, m.file);
  const source = readFileSync(path, 'utf8');
  if (source.split(m.from).length !== 2) throw new Error(`mutant ${name}: expected one match in ${m.file}`);
  writeFileSync(path, source.replace(m.from, m.to));
}

function runSnippets(src) {
  const report = join(SCRATCH, `vitest-${src}.json`);
  spawnSync('npx', ['vitest', 'run', '--config', 'snippets/vitest.config.ts', '--reporter=json', `--outputFile=${report}`], {
    encoding: 'utf8',
    env: { ...process.env, SRC: src, FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  const results = JSON.parse(readFileSync(report, 'utf8')).testResults.flatMap((f) => f.assertionResults);
  return Object.fromEntries(
    results.map((r) => [r.title, r.status === 'passed' ? { status: 'passed' } : { status: r.status, error: r.failureMessages[0].split('\n')[0] }]),
  );
}

const original = runSnippets('original');
const snippets = SNIPPETS.map(({ test, mutant }) => ({ test, mutant, original: original[test], mutated: runSnippets(mutant)[test] }));

const load = async (name) => (await import(pathToFileURL(resolve(SCRATCH, name, 'punycode.ts')).href)).toASCII;
const [before, after] = [await load('original'), await load('258')];
const inputs = PUNYCODE_INPUTS.map((input) => ({ input, original: before(input), mutated: after(input), same: before(input) === after(input) }));

mkdirSync(join(OUT, '..'), { recursive: true });
writeFileSync(
  OUT,
  `${JSON.stringify({ snippets, mutant258: { inputs, differ: inputs.filter((i) => !i.same).map((i) => i.input) } }, null, 2)}\n`,
);
console.log(`wrote ${OUT}`);
