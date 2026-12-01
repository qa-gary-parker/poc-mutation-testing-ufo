// Records the chapter 3 walkthrough from results/ch3-report on stage.html, timed to the narration.
import { test, type Browser, type Locator, type Page } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(here, 'out');
const SPEED = process.env.SPEED ?? '1.15';
const VOICE = process.env.VOICE ?? '';
// Narration clips: NARRATE renders one line (`NARRATE [-v VOICE] -s SPEED -o out.wav "line"`), NARRATE_CHECK checks them all.
// The hash of NARRATE_KEY_FILE joins the clip cache key, so a change to that file renders every line again.
const NARRATE = process.env.NARRATE ?? '';
const NARRATE_CHECK = process.env.NARRATE_CHECK ?? '';
const keyFile = process.env.NARRATE_KEY_FILE ?? '';
const VOICE_KEY = VOICE && keyFile && fs.existsSync(keyFile) ? `${VOICE}:${crypto.createHash('sha1').update(fs.readFileSync(keyFile)).digest('hex').slice(0, 8)}` : VOICE;
// HQ=1: 2x-DPR CDP screencast instead of recordVideo, voice chain, -14 LUFS, variable pauses, room tone
const HQ = !!process.env.HQ;
const GAP = 550;
const GAP_IN = 380; // HQ: pause within a chapter
const GAP_OUT = 1000; // HQ: pause before a new chapter
// A step whose actions outlast its narration still shows its final state this long before the next step
const HOLD = 1200;
// FAST=1: no narration, one screenshot per step in out/frames, no video
const FAST = !!process.env.FAST;
// PLAN=1: render the narration, write the predicted out/narration.tsv and out/chapters.txt, no recording
const PLAN = !!process.env.PLAN;

const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8');
const CH3 = path.join('results', 'ch3-report');
const json = (...p: string[]) => JSON.parse(read(CH3, ...p));
type Pos = { line: number; column: number };
type Mutant = { id: string; file: string; mutatorName: string; replacement: string; status: string; static?: boolean; coveredBy?: string[]; location: { start: Pos; end: Pos } };
type Counts = { total: number; killed: number; timeout: number; survived: number; noCoverage: number; runtimeErrors: number; compileErrors: number; ignored: number; score: number; coveredScore: number };
const SUM = json('summary.json') as { subject: { repo: string; sha: string; version: string }; runs: number; runScores: number[]; tests: number; mutation: Counts; static: { total: number; killed: number; survived: number }; reportTests: number; byFile: Record<string, Counts>; survivedByMutator: Record<string, number>; noCoverageByMutator: Record<string, number> };
const ENV = json('env.json');
const SNIP = json('snippets.json') as { snippets: { test: string; mutant: string; original: { status: string }; mutated: { status: string; error: string } }[]; mutant258: { inputs: { input: string; original: string; mutated: string; same: boolean }[]; differ: string[] } };
const REPORT = json('mutation.json') as { files: Record<string, { source: string; mutants: Omit<Mutant, 'file'>[] }>; testFiles: Record<string, { tests: unknown[] }> };
const TEST_TXT = read(CH3, 'test.txt');
const STRYKER = (i: number) => read(CH3, `stryker-${i}.txt`);
const LOAD = JSON.parse(read('results', 'ch3-report-under-load', 'differ.json')) as { loadAverage1m: number; mutants: { id: string; static: boolean; run1: string; run2: string }[] };
const LOAD_LOG = (i: number) => read('results', 'ch3-report-under-load', `stryker-${i}.txt`);
const CONFIG = read('stryker.config.mjs');
const MEASURE = read('scripts', 'measure-ch3.mjs');
// From origin/main, so uncommitted work in the clone never reaches the video
const WORKFLOW = execFileSync('git', ['show', 'origin/main:.github/workflows/measure.yml'], { cwd: root, encoding: 'utf8' });
const GAPS_TEST = read('snippets', 'gaps.test.ts');
const UTIL_TEST = read('subject', 'test', 'utilities.test.ts');

const SRC = Object.fromEntries(Object.entries(REPORT.files).map(([f, x]) => [f.replace('subject/src/', ''), x.source]));
const ALL: Mutant[] = Object.entries(REPORT.files).flatMap(([f, x]) => x.mutants.map((m) => ({ ...m, file: f.replace('subject/src/', '') })));
const BY_ID = Object.fromEntries(ALL.map((m) => [m.id, m]));
const lines = (f: string) => SRC[f].split('\n');
const offset = (f: string, p: Pos) => lines(f).slice(0, p.line - 1).reduce((a, l) => a + l.length + 1, 0) + p.column - 1;
const original = (m: Mutant) => SRC[m.file].slice(offset(m.file, m.location.start), offset(m.file, m.location.end));
const count = (ms: Mutant[], status: string) => ms.filter((m) => m.status === status).length;
const inFile = (f: string) => ALL.filter((m) => m.file === f);
const onLine = (f: string, line: number) => inFile(f).filter((m) => m.location.start.line === line);
const undetected = (ms: Mutant[]) => ms.filter((m) => m.status === 'Survived' || m.status === 'NoCoverage');
const covered = (id: string) => BY_ID[id].coveredBy!.length;
const allFilesScore = (log: string) => Number(/All files\s+\|\s+([\d.]+)/.exec(log)![1]);
const r1 = (n: number) => Math.round(n * 10) / 10;
// The source lines a mutant changes, before and after
const diff = (m: Mutant) => {
  const L = lines(m.file);
  const { start, end } = m.location;
  const first = L[start.line - 1];
  const indent = first.length - first.trimStart().length;
  const before = L.slice(start.line - 1, end.line).map((l) => `- ${l.slice(indent)}`).join('\n');
  return [before, `+ ${(first.slice(0, start.column - 1) + m.replacement + L[end.line - 1].slice(end.column - 1)).slice(indent)}`];
};

const M = SUM.mutation;
const DETECTED = M.killed + M.timeout;
const UNDETECTED = M.survived + M.noCoverage;
const SCORED = DETECTED + UNDETECTED;
const F = (f: string) => SUM.byFile[`src/${f}`];
const M397 = BY_ID['397'];
const M405 = BY_ID['405'];
const M595 = BY_ID['595'];
const M95 = BY_ID['95'];
const M258 = BY_ID['258'];
const M221 = BY_ID['221'];
const LINE62 = onLine('query.ts', 62);
const TIMEOUTS = ALL.filter((m) => m.status === 'Timeout');
const SP_CASES = [...UTIL_TEST.slice(UTIL_TEST.indexOf('describe("isScriptProtocol"')).split('];')[0].matchAll(/out: (true|false)/g)].map((x) => x[1]);
const SNIP397 = SNIP.snippets.find((s) => s.mutant === '397')!;
const SNIP595 = SNIP.snippets.find((s) => s.mutant === '595')!;
const DEFAULT_PARAMS = ['encoding.ts:174', 'parse.ts:51', 'query.ts:48', 'url.ts:23'].map((at) => {
  const [f, l] = at.split(':');
  const found = onLine(f, Number(l)).filter((m) => m.mutatorName === 'StringLiteral' && m.status === 'NoCoverage');
  if (found.length !== 1) throw new Error(`${found.length} no-coverage string mutants at ${at}`);
  return found[0];
});
const RUN_TESTS = ENV.runs as { score: number; tests: { total: number; killing: number } }[];
const LOAD_SCORES = [1, 2].map((i) => allFilesScore(LOAD_LOG(i)));

// Every number the narration says, checked against the data before recording
const SPOKEN: [string, number, number][] = [
  ['ufo tests (Vitest)', SUM.tests, 489],
  ['score, one decimal', r1(M.score), 82.6],
  ['score of covered code, one decimal', r1(M.coveredScore), 88.2],
  ['mutants', M.total, 1011],
  ['mutants recounted from mutation.json', ALL.length, 1011],
  ['undetected', UNDETECTED, 176],
  ['survived', M.survived, 112],
  ['survived recounted', count(ALL, 'Survived'), 112],
  ['no coverage', M.noCoverage, 64],
  ['no coverage recounted', count(ALL, 'NoCoverage'), 64],
  ['killed', M.killed, 823],
  ['killed recounted', count(ALL, 'Killed'), 823],
  ['timeouts', M.timeout, 12],
  ['timeouts recounted', TIMEOUTS.length, 12],
  ['detected', DETECTED, 835],
  ['scored mutants', SCORED, 1011],
  ['covered mutants', DETECTED + M.survived, 947],
  ['runtime + compile errors', M.runtimeErrors + M.compileErrors, 0],
  ['files mutated', Object.keys(SUM.byFile).length, 6],
  ['Stryker runs', SUM.runs, 2],
  ['Stryker major version', Number(ENV['@stryker-mutator/core'].split('.')[0]), 10],
  ['url.ts score, one decimal', r1(F('url.ts').score), 75.6],
  ['url.ts covered score, one decimal', r1(F('url.ts').coveredScore), 89.5],
  ['url.ts no coverage', F('url.ts').noCoverage, 14],
  ['url.ts undetected', F('url.ts').survived + F('url.ts').noCoverage, 22],
  ['utils.ts score, one decimal', r1(F('utils.ts').score), 84.5],
  ['utils.ts covered score, one decimal', r1(F('utils.ts').coveredScore), 86.9],
  ['utils.ts survived', F('utils.ts').survived, 60],
  ['utils.ts undetected', F('utils.ts').survived + F('utils.ts').noCoverage, 73],
  ['punycode.ts score, one decimal', r1(F('punycode.ts').score), 73.9],
  ['punycode.ts undetected', F('punycode.ts').survived + F('punycode.ts').noCoverage, 47],
  ['ConditionalExpression survivors', SUM.survivedByMutator.ConditionalExpression, 41],
  ['StringLiteral no coverage', SUM.noCoverageByMutator.StringLiteral, 34],
  ['punycode.ts timeouts', TIMEOUTS.filter((m) => m.file === 'punycode.ts').length, 12],
  ['load average, whole', Math.round(LOAD.loadAverage1m), 32],
  ['mutants that timed out under load', LOAD.mutants.length, 9],
  ['of those, survived in run 1', LOAD.mutants.filter((m) => m.run1 === 'Survived').length, 8],
  ['of those, killed in run 1', LOAD.mutants.filter((m) => m.run1 === 'Killed').length, 1],
  ['under-load run 1 score, one decimal', r1(LOAD_SCORES[0]), 82.6],
  ['under-load run 2 score, one decimal', r1(LOAD_SCORES[1]), 83.4],
  ['#397 covered by', covered('397'), 38],
  ['line 62 mutants', LINE62.length, 10],
  ['line 62 killed', count(LINE62, 'Killed'), 3],
  ['line 62 survived', count(LINE62, 'Survived'), 6],
  ['line 62 no coverage', count(LINE62, 'NoCoverage'), 1],
  ['line 62 undetected', undetected(LINE62).length, 7],
  ['#595 covered by', covered('595'), 6],
  ['isScriptProtocol test cases', SP_CASES.length, 6],
  ['#95 covered by', covered('95'), 104],
  ['#258 inputs', SNIP.mutant258.inputs.length, 7],
  ['#258 inputs that differ', SNIP.mutant258.inputs.filter((x) => !x.same).length, 1],
  ['killing tests, run 1', RUN_TESTS[0].tests.killing, 168],
  ['killing tests, run 2', RUN_TESTS[1].tests.killing, 170],
  ['report tests', SUM.reportTests, 487],
  ['report tests recounted', Object.values(REPORT.testFiles).reduce((a, f) => a + f.tests.length, 0), 487],
  ['tests Vitest runs minus report tests (two pairs share a name)', SUM.tests - SUM.reportTests, 2],
];
for (const [what, got, said] of SPOKEN) if (got !== said) throw new Error(`narration says ${said} for ${what}, data has ${got}`);
const checks: [string, boolean][] = [
  ['StrykerJS 10.1.1, Vitest 4.1.5', ENV['@stryker-mutator/core'] === '10.1.1' && ENV.vitest === '4.1.5'],
  ['ufo at f06c800, v1.6.4', SUM.subject.sha.startsWith('f06c800') && SUM.subject.version === '1.6.4'],
  ["ufo's suite passes", new RegExp(`Tests\\s+${SUM.tests} passed \\(${SUM.tests}\\)`).test(TEST_TXT)],
  ['the source in the report is the source in subject/', Object.keys(SRC).every((f) => SRC[f] === read('subject', 'src', f))],
  ['Stryker mutates subject/src except index.ts, default mutators, perTest', CONFIG.includes("'!subject/src/index.ts'") && !CONFIG.includes('mutator') && CONFIG.includes("coverageAnalysis: 'perTest'")],
  ['Stryker logs 6 files, 1011 mutants', /Instrumented 6 source file\(s\) with 1011 mutant\(s\)/.test(STRYKER(1))],
  ['both runs scored the same, and the summary score', SUM.runScores.every((s) => s === M.score) && [1, 2].every((i) => allFilesScore(STRYKER(i)) === M.score)],
  ['score = (killed + timeout) / scored', Math.round((DETECTED / SCORED) * 10000) / 100 === M.score],
  ['covered score = detected / (detected + survived)', Math.round((DETECTED / (DETECTED + M.survived)) * 10000) / 100 === M.coveredScore],
  ['punycode.ts has the lowest score', Object.values(SUM.byFile).every((c) => c.score >= F('punycode.ts').score)],
  ['url.ts has the widest gap, utils.ts a narrow one', Object.values(SUM.byFile).every((c) => c.coveredScore - c.score <= F('url.ts').coveredScore - F('url.ts').score) && F('utils.ts').coveredScore - F('utils.ts').score < 3],
  ['punycode.ts says it is a minified copy of punycode 2.1.1', lines('punycode.ts')[2].includes('Tree-shaked + Minified version of punycode@2.1.1')],
  ['ConditionalExpression is the biggest survivor group, StringLiteral the biggest no-coverage group', Object.values(SUM.survivedByMutator).every((n) => n <= 41) && Object.values(SUM.noCoverageByMutator).every((n) => n <= 34)],
  ['the default parameters shown are no-coverage string mutants of = ""', DEFAULT_PARAMS.every((m) => original(m) === '""' && /\w+ = $/.test(lines(m.file)[m.location.start.line - 1].slice(0, m.location.start.column - 1)))],
  ['#221: the loop body n = e(n / 35) emptied, Timeout', M221.status === 'Timeout' && original(M221).includes('n = e(n / 35);') && M221.replacement === '{}' && M221.file === 'punycode.ts'],
  ['under load: all 9 static, every one a Timeout in run 2', LOAD.mutants.every((m) => m.static && m.run2 === 'Timeout' && BY_ID[m.id].static && BY_ID[m.id].status === m.run1)],
  ['the measure fails when the runs differ', MEASURE.includes('if (differ.length) throw new Error(`the ${RUNS} Stryker runs differ')],
  ['parseQuery promises to ignore __proto__ and constructor', SRC['query.ts'].includes('The `__proto__` and `constructor` keys are ignored to prevent prototype pollution.')],
  ['#397: the guard replaced with false, Survived', M397.status === 'Survived' && original(M397) === 'key === "__proto__" || key === "constructor"' && M397.replacement === 'false' && M397.location.start.line === 62],
  ['#405: the guard body emptied, NoCoverage, covered by 0', M405.status === 'NoCoverage' && M405.replacement === '{}' && original(M405).includes('continue;') && covered('405') === 0 && M405.location.start.line === 62],
  ['#397 test passes on ufo and fails with the mutant, __proto__ in the result', SNIP397.original.status === 'passed' && SNIP397.mutated.status === 'failed' && SNIP397.mutated.error.includes("__proto__: 'x'") && GAPS_TEST.includes("parseQuery('__proto__=x&constructor=y&a=1')).toEqual({ a: '1' })")],
  ['#595: isScriptProtocol replaced with true, Survived', M595.status === 'Survived' && original(M595) === '!!protocol && PROTOCOL_SCRIPT_RE.test(protocol)' && M595.replacement === 'true'],
  ['every isScriptProtocol case expects true', SP_CASES.every((x) => x === 'true')],
  ['the doc comment shows https://example.com as false', SRC['utils.ts'].includes('isScriptProtocol("https://example.com"); // false')],
  ['#595 test passes on ufo and fails with "expected true to be false"', SNIP595.original.status === 'passed' && SNIP595.mutated.status === 'failed' && SNIP595.mutated.error.startsWith('AssertionError: expected true to be false') && GAPS_TEST.includes("isScriptProtocol('https:')).toBe(false)")],
  ['#95: the ? removed from the regex, path defaults to ""', M95.status === 'Survived' && original(M95) === '/([^#/?]*)(.*)?/' && M95.replacement === '/([^#/?]*)(.*)/' && lines('parse.ts')[M95.location.start.line - 1].includes('let [, host = "", path = ""]')],
  ['#258: the surrogate-pair check replaced with true, Survived', M258.status === 'Survived' && original(M258) === 'r >= 55296 && r <= 56319 && o < e' && M258.replacement === 'true'],
  ['#258: emoji and accented input give the same output, only a lone low surrogate after a character differs', ['münchen.de', '😀.example', 'a😀b.com'].every((i) => SNIP.mutant258.inputs.find((x) => x.input === i)?.same) && SNIP.mutant258.differ.length === 1 && SNIP.mutant258.differ[0] === 'a\udc00.com'],
  ['the 2 runs keep every status: the killing count changes, the score does not', RUN_TESTS.every((r) => r.score === M.score) && RUN_TESTS[0].tests.killing !== RUN_TESTS[1].tests.killing],
  ['the workflow checks the copy, runs the measure, and fails if the summary changes', WORKFLOW.includes('diff -r /tmp/ufo/src subject/src') && WORKFLOW.includes('npm run measure:ch3') && WORKFLOW.includes('git diff --exit-code results/ch3-report/summary.json')],
];
for (const [what, ok] of checks) if (!ok) throw new Error(`narration says: ${what}`);

function speech(text: string) {
  if (FAST) return { wav: '', seconds: 0.3 };
  const dir = path.join(outDir, 'audio');
  fs.mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, crypto.createHash('sha1').update(VOICE_KEY + SPEED + text).digest('hex').slice(0, 12) + '.wav');
  if (!fs.existsSync(wav)) {
    if (!NARRATE) throw new Error(`no clip for "${text}" and no NARRATE command`);
    execFileSync(NARRATE, [...(VOICE ? ['-v', VOICE] : []), '-s', SPEED, '-o', wav, text]);
  }
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], { encoding: 'utf8' }));
  return { wav, seconds };
}

// Screenshots of Stryker's own HTML report, taken before the recording starts
type Box = [number, number, number, number];
type Shot = { file: string; url: string; boxes: Record<string, Box> };
const RW = 1400;
const RH = 596;
const SHOT_DIR = path.join(outDir, 'shots');
async function reportShots(browser: Browser): Promise<Record<string, Shot>> {
  fs.rmSync(SHOT_DIR, { recursive: true, force: true });
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const context = await browser.newContext({ viewport: { width: RW, height: RH }, deviceScaleFactor: 2, colorScheme: 'dark' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const report = 'file://' + path.join(root, CH3, 'mutation.html');
  const pct = async (...locs: Locator[]): Promise<Box> => {
    const bs = await Promise.all(locs.map(async (l) => (await l.boundingBox())!));
    const x = Math.min(...bs.map((b) => b.x)) - 6, y = Math.min(...bs.map((b) => b.y)) - 4;
    const w = Math.max(...bs.map((b) => b.x + b.width)) + 6 - x, h = Math.max(...bs.map((b) => b.y + b.height)) + 4 - y;
    return [(x / RW) * 100, (y / RH) * 100, (w / RW) * 100, (h / RH) * 100];
  };
  const open = async (hash: string) => {
    await page.goto(`${report}#${hash}`);
    await page.addStyleTag({ content: '.stryker-image{display:none!important}' });
    await page.waitForTimeout(800);
  };
  const shots: Record<string, Shot> = {};
  const snap = async (name: string, url: string, boxes: Record<string, Box> = {}) => {
    await page.waitForTimeout(400);
    const file = path.join(SHOT_DIR, `${name}.png`);
    await page.screenshot({ path: file });
    shots[name] = { file: path.relative(here, file), url, boxes };
  };
  const row = (name: string) => page.locator('tr', { has: page.locator('td', { hasText: new RegExp(`^\\s*${name.replace('.', '\\.')}\\s*$`) }) }).first();

  await open('mutant');
  await page.locator('mte-result-status-bar').first().evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -10); });
  await page.waitForTimeout(300);
  const scoreHead = page.locator('th', { hasText: 'Mutation Score' }).first();
  const lastRow = row('utils.ts');
  const hb = (await scoreHead.boundingBox())!;
  const lb = (await lastRow.boundingBox())!;
  const scoreCols: Box = [((hb.x - 6) / RW) * 100, ((hb.y - 4) / RH) * 100, ((hb.width + 12) / RW) * 100, ((lb.y + lb.height + 4 - hb.y + 4) / RH) * 100];
  await snap('files', 'reports/mutation/mutation.html · All files', {
    scores: scoreCols,
    url: await pct(row('url.ts')),
    utils: await pct(row('utils.ts')),
    punycode: await pct(row('punycode.ts')),
  });

  // One mutant opened: the report shows the diff and a drawer with its status and how many tests ran it
  const mutant = async (name: string, m: Mutant) => {
    await open(`mutant/${m.file}`);
    const dot = page.locator(`svg.mutant-dot[data-mutant-id="${m.id}"]`);
    await dot.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await dot.click();
    await page.waitForTimeout(600);
    await dot.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.mouse.wheel(0, 90);
    // The half-open drawer is a fixed 120 px; grow it so a third line (a Timeout's reason) is not cut off
    await page.locator('mte-drawer-mutant mte-drawer').first().evaluate((e) => {
      const top = e.getBoundingClientRect().top;
      const end = e.shadowRoot!.querySelector('aside')!.getBoundingClientRect().bottom + 12;
      e.style.height = `${Math.max(e.getBoundingClientRect().height, end - top)}px`;
    });
    await page.waitForTimeout(400);
    const drawer = page.locator('mte-drawer-mutant').first();
    await snap(name, `reports/mutation/mutation.html · ${m.file} · #${m.id}`, { drawer: await pct(drawer.locator('header, h2, span', { hasText: m.status === 'NoCoverage' ? /NoCoverage|Not covered/ : m.status }).first()) });
  };
  await mutant('m397', M397);
  await mutant('m405', M405);
  await mutant('m595', M595);
  await mutant('m95', M95);
  await mutant('m221', M221);
  await context.close();
  return shots;
}

type Stage = (fn: string, ...args: unknown[]) => Promise<void>;
type Step = { ch?: string; cap: string; say: string; act?: (S: Stage, page: Page) => Promise<unknown> };

let SHOTS: Record<string, Shot> = {};
const shot = async (S: Stage, name: string, ring?: string, lite = false) => {
  await S('clear');
  await S('shot', SHOTS[name].file, SHOTS[name].url, 'wide');
  if (ring) await S('ring', SHOTS[name].boxes[ring], 'warn', lite);
};
const pctTxt = (n: number) => `${n}%`;
const showDiff = async (S: Stage, id: string, m: Mutant) => {
  const [a, b] = diff(m);
  await S('code', id, a, 'del');
  await S('code', id, b, 'ins');
};
const excerpt = (f: string, from: number, to: number) => lines(f).slice(from - 1, to).map((l, i) => `${String(from + i).padStart(3)}  ${l}`).join('\n');
const statusStack = async (S: Stage, title: string) => {
  await S('clear');
  await S('chart', title, `StrykerJS ${ENV['@stryker-mutator/core']} on unjs/ufo · results/ch3-report/summary.json`);
  await S('stack', 'all mutants', [[M.killed, 'pass'], [M.timeout, 'blue'], [M.survived, 'fail'], [M.noCoverage, 'warn']], M.total);
  await S('key', [[`killed ${M.killed}`, 'pass'], [`timeout ${M.timeout}`, 'blue'], [`survived ${M.survived}`, 'fail'], [`no coverage ${M.noCoverage}`, 'warn']]);
};
const mutatorBars = async (S: Stage, title: string, by: Record<string, number>, total: number, color: string) => {
  await S('clear');
  await S('chart', title, `results/ch3-report/summary.json · ${total} mutants`);
  const top = Object.entries(by).slice(0, 5);
  for (const [k, n] of top) await S('bar', k, n, total, color, `of ${total}`);
  const rest = Object.values(by).slice(5);
  await S('bar', `${rest.length} more mutators`, rest.reduce((a, n) => a + n, 0), total, 'muted', `of ${total}`);
};

const steps: Step[] = [
  {
    ch: 'The problem',
    cap: `StrykerJS on unjs/ufo · ${SUM.tests} tests · mutation score ${pctTxt(M.score)}`,
    say: 'I ran Stryker on U F O, a URL library with four hundred and eighty-nine tests. It scored eighty-two point six percent.',
    act: (S) => S('card', `<h1>unjs/ufo · ${SUM.tests} tests</h1><div class="cols"><div class="col"><span class="mono">mutation score</span><b class="g">${pctTxt(M.score)}</b><span>StrykerJS ${ENV['@stryker-mutator/core']}, 2 runs, the same both times</span></div></div>`),
  },
  {
    cap: `${UNDETECTED} of ${M.total} mutants undetected: ${M.survived} survived · ${M.noCoverage} no coverage`,
    say: 'One hundred and seventy-six of its one thousand and eleven mutants went undetected. A hundred and twelve survived, and sixty-four had no coverage.',
    act: (S) => S('append', '.cols', `<div class="col"><span class="mono">undetected, of ${M.total} mutants</span><b class="r">${UNDETECTED}</b><span>${M.survived} survived + ${M.noCoverage} no coverage</span></div>`),
  },
  {
    cap: 'A mutation report is a list of questions, not a list of bugs',
    say: 'That report is a list of questions, not a list of bugs. Each one is a change to the code that no test noticed.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>A list of questions</h1><h2>not a list of bugs</h2><p>each undetected mutant is a change to the code that no test noticed</p>');
    },
  },
  {
    cap: `Which of the ${UNDETECTED} to read first · which to leave`,
    say: 'So which of the one hundred and seventy-six should you read first? And which should you leave alone?',
    act: (S) => S('append', '.card', `<h2 style="margin-top:56px" class="w">which of the ${UNDETECTED} first? which to leave?</h2>`),
  },
  {
    cap: 'In this video',
    say: 'In this video: what each status means. Where to look first. What the mutator tells you. Why timeouts are not gaps. The survivors worth a test, and the ones to leave.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>In this video</h1><ul><li><b>1</b>what each status means</li><li><b>2</b>where to look first: two scores per file</li><li><b>3</b>what the mutator tells you</li><li><b>4</b>timeouts</li><li><b>5</b>survivors worth a test · survivors to leave</li></ul>');
    },
  },

  {
    ch: 'The subject',
    cap: `${SUM.subject.repo} at ${SUM.subject.sha.slice(0, 7)} (v${SUM.subject.version}) · source and tests copied unchanged`,
    say: 'The subject is U F O at a pinned commit. Its source and its tests are copied into the repository unchanged.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>${SUM.subject.repo}</h1><h2>commit ${SUM.subject.sha.slice(0, 7)} · v${SUM.subject.version}</h2><p>subject/src and subject/test: copied unchanged, checked in CI against the pinned commit</p>`);
    },
  },
  {
    cap: `ufo's own Vitest suite: ${SUM.tests} tests, all pass`,
    say: 'Its own Vitest suite runs four hundred and eighty-nine tests, and they all pass.',
    act: async (S) => {
      await S('clear');
      await S('term', 't', 'npm run test:subject · results/ch3-report/test.txt', 'pass', 'big');
      await S('code', 't', TEST_TXT.split('\n').filter((l) => /^\s+(Test Files|Tests)\s/.test(l)).map((l) => l.trim()).join('\n'));
    },
  },
  {
    cap: `StrykerJS ${ENV['@stryker-mutator/core']} · every file in src except index.ts · default mutators`,
    say: 'Stryker J S, version ten, mutates every file in source, except index dot T S, which only re-exports the others. It uses the default mutators.',
    act: async (S) => {
      await S('clear');
      await S('term', 'c', 'stryker.config.mjs', 'blue', 'big');
      await S('code', 'c', CONFIG.trim());
      await S('mark', 'c', "mutate: [");
    },
  },
  {
    cap: `6 files · ${M.total} mutants`,
    say: 'That gives one thousand and eleven mutants, across six files.',
    act: async (S) => {
      await S('clear');
      await S('term', 'r', 'npx stryker run · results/ch3-report/stryker-1.txt', 'warn');
      await S('code', 'r', STRYKER(1).split('\n').filter((l) => /ProjectReader|Instrumenter/.test(l)).map((l) => l.replace(/^\S+ \(\d+\) INFO /, '')).join('\n'));
      await S('mark', 'r', 'Instrumented');
    },
  },
  {
    cap: `${SUM.runs} Stryker runs · ${pctTxt(M.score)} both times · every mutant the same status`,
    say: 'Stryker ran twice. Both runs scored the same, and every mutant had the same status in both.',
    act: async (S) => {
      const txt = STRYKER(1).split('\n');
      const h = txt.findIndex((l) => l.startsWith('File         |'));
      await S('code', 'r', `\n${''.padEnd(8)}${txt[h - 1]}\n${''.padEnd(8)}${txt[h]}`);
      for (const i of [1, 2]) await S('code', 'r', `${`run ${i}`.padEnd(8)}${STRYKER(i).split('\n').find((l) => l.startsWith('All files'))}`);
      await S('mark', 'r', 'run 1');
      await S('mark', 'r', 'run 2');
    },
  },
  {
    cap: 'A survivor here is a gap in the suite, not a bug in ufo',
    say: 'One thing to keep in mind. A survivor in an open source library is a gap in the suite, not a bug. It says nothing about whether U F O is wrong.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>A survivor is a suite gap</h1><h2>not a bug in ufo</h2><p>a change to the code that no test noticed</p>');
    },
  },

  {
    ch: 'What each status means',
    cap: 'Killed: a test failed with the mutant in place',
    say: 'Stryker gives each mutant one status. Killed means at least one test failed with the mutant in place. The suite noticed.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>Each mutant gets one status</h1><ul id="st"><li><b class="g">✓</b>Killed<span>a test failed with the mutant in place</span></li></ul>');
    },
  },
  {
    cap: 'Survived: tests ran the mutated code, and all of them passed',
    say: 'Survived means tests ran the mutated code, and all of them passed. The report\'s own tooltip says it plainly: you\'re missing a test for them.',
    act: (S) => S('append', '#st', '<li><b class="r">✗</b>Survived<span>tests ran the mutated code and all passed: "You\'re missing a test for them."</span></li>'),
  },
  {
    cap: 'No coverage: no test ran the mutated code at all',
    say: 'No coverage means no test ran the mutated code at all.',
    act: (S) => S('append', '#st', '<li><b class="w">✗</b>No coverage<span>no test ran the mutated code</span></li>'),
  },
  {
    cap: 'Timeout: the mutant ran far too long · counted as detected',
    say: 'Timeout means the mutant ran far longer than the normal run, usually an endless loop. Stryker counts it as detected.',
    act: (S) => S('append', '#st', '<li><b class="b">✓</b>Timeout<span>ran far longer than the normal run: counted as detected</span></li>'),
  },
  {
    cap: `Runtime and compile errors: left out of the score · ${M.runtimeErrors + M.compileErrors} here`,
    say: 'Runtime and compile errors are mutants that broke the run, or the build. They are left out of the score. There were none here.',
    act: (S) => S('append', '#st', `<li><b class="m">-</b>Runtime / compile error<span>broke the run or the build: left out of the score · ${M.runtimeErrors + M.compileErrors} here</span></li>`),
  },
  {
    cap: `${DETECTED} detected (${M.killed} killed + ${M.timeout} timeout) · ${M.survived} survived · ${M.noCoverage} no coverage`,
    say: 'Here are U F O\'s mutants, by status. Eight hundred and thirty-five detected, which is killed plus timeout. A hundred and twelve survived. Sixty-four with no coverage.',
    act: (S) => statusStack(S, `${M.total} mutants by status`),
  },
  {
    cap: `Mutation score = (killed + timeout) ÷ all = ${DETECTED} ÷ ${SCORED} = ${pctTxt(M.score)}`,
    say: 'The mutation score is killed plus timeout, over all of them. Eight hundred and thirty-five, over one thousand and eleven. Eighty-two point six percent.',
    act: (S) => S('append', '.chart', `<h2 class="mono" style="margin-top:48px;font-size:38px">mutation score = <span class="g">${DETECTED}</span> ÷ ${SCORED} = <span class="g">${pctTxt(M.score)}</span></h2>`),
  },
  {
    cap: `Score of covered code: no-coverage mutants left out · ${DETECTED} ÷ ${DETECTED + M.survived} = ${pctTxt(M.coveredScore)}`,
    say: 'The score of covered code leaves out the sixty-four with no coverage. Eight hundred and thirty-five, over nine hundred and forty-seven. Eighty-eight point two percent.',
    act: (S) => S('append', '.chart', `<h2 class="mono" style="margin-top:20px;font-size:38px">score of covered code = <span class="g">${DETECTED}</span> ÷ ${DETECTED + M.survived} = <span class="g">${pctTxt(M.coveredScore)}</span></h2>`),
  },
  {
    cap: 'The HTML report shows both scores, for every file',
    say: 'Stryker\'s H T M L report shows both scores, for every file. The gap between them is the first thing to read.',
    act: (S) => shot(S, 'files', 'scores'),
  },

  {
    ch: 'Where to look first',
    cap: `url.ts: ${pctTxt(F('url.ts').score)} of all mutants · ${pctTxt(F('url.ts').coveredScore)} of covered ones`,
    say: 'Take url dot T S. It scores seventy-five point six percent of all its mutants, but eighty-nine point five percent of the covered ones.',
    act: (S) => shot(S, 'files', 'url'),
  },
  {
    cap: `url.ts: ${F('url.ts').noCoverage} of its ${F('url.ts').survived + F('url.ts').noCoverage} undetected mutants have no coverage`,
    say: 'Fourteen of its twenty-two undetected mutants have no coverage. A wide gap means code that no test runs. The fix is a test that calls that code.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>Wide gap</h1><h2>url.ts: <span class="w">${F('url.ts').noCoverage} no coverage</span> of ${F('url.ts').survived + F('url.ts').noCoverage} undetected</h2><p>code that no test runs → write a test that calls it</p>`);
    },
  },
  {
    cap: `utils.ts: ${pctTxt(F('utils.ts').score)} · ${pctTxt(F('utils.ts').coveredScore)} · ${F('utils.ts').survived} of its ${F('utils.ts').survived + F('utils.ts').noCoverage} undetected survived`,
    say: 'Now utils dot T S. Eighty-four point five, and eighty-six point nine. Sixty of its seventy-three undetected mutants survived.',
    act: (S) => shot(S, 'files', 'utils'),
  },
  {
    cap: 'Narrow gap: tests run the code, but do not check it',
    say: 'A narrow gap means tests that run the code, but do not check it. The fix is a sharper assertion, in a test that already exists.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>Narrow gap</h1><h2>utils.ts: <span class="r">${F('utils.ts').survived} survived</span> of ${F('utils.ts').survived + F('utils.ts').noCoverage} undetected</h2><p>tests run the code but do not check it → a sharper assertion in a test that exists</p>`);
    },
  },
  {
    cap: `punycode.ts: the lowest score, ${pctTxt(F('punycode.ts').score)} · ${F('punycode.ts').survived + F('punycode.ts').noCoverage} undetected`,
    say: 'The punycode file has the lowest score, seventy-three point nine percent, and forty-seven undetected mutants.',
    act: (S) => shot(S, 'files', 'punycode'),
  },
  {
    cap: 'Its header: "Tree-shaked + Minified version of punycode@2.1.1"',
    say: 'Check what a file is, before you read its survivors. This one\'s header says it is a tree shaken, minified copy of the punycode package.',
    act: async (S) => {
      await S('clear');
      await S('term', 'p', 'subject/src/punycode.ts', 'blue', 'big');
      await S('code', 'p', excerpt('punycode.ts', 1, 11));
      await S('mark', 'p', 'Tree-shaked');
    },
  },
  {
    cap: 'Vendored, minified code: read its survivors last, or leave it out of mutate',
    say: 'It is vendored code. Read its survivors last, or leave it out of the files that Stryker mutates.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>Vendored code</h1><h2>read its survivors last</h2><p>or leave it out of <span class="mono">mutate</span> in stryker.config.mjs</p>');
    },
  },

  {
    ch: 'What the mutator tells you',
    cap: `The mutator: the kind of change · survivors by mutator, ${M.survived} in all`,
    say: 'Next, the mutator. It is the kind of change Stryker made, and it tells you what kind of check is missing.',
    act: (S) => mutatorBars(S, 'Survived, by mutator', SUM.survivedByMutator, M.survived, 'fail'),
  },
  {
    cap: `ConditionalExpression: ${SUM.survivedByMutator.ConditionalExpression} of ${M.survived} survivors`,
    say: 'Conditional expression is the biggest group. Forty-one of the hundred and twelve survivors.',
    act: async (S) => {
      await S('clear');
      await S('chart', 'Survived, by mutator', `results/ch3-report/summary.json · ${M.survived} mutants`);
      await S('bar', 'ConditionalExpression', SUM.survivedByMutator.ConditionalExpression, M.survived, 'fail', `of ${M.survived}`);
      await S('bar', 'every other mutator', M.survived - SUM.survivedByMutator.ConditionalExpression, M.survived, 'muted', `of ${M.survived}`);
    },
  },
  {
    cap: 'A condition replaced with true or false · no test needed the other outcome',
    say: 'Stryker replaces a condition with true, or with false. A survivor means no test needed the other outcome.',
    act: async (S) => {
      await S('clear');
      await S('term', 'x', 'two ConditionalExpression survivors', 'fail', 'big');
      for (const m of [M397, M595]) {
        await S('code', 'x', `${m.file}:${m.location.start.line} · #${m.id}`, 'o');
        await showDiff(S, 'x', m);
        await S('code', 'x', ' ');
      }
    },
  },
  {
    cap: `StringLiteral: ${SUM.noCoverageByMutator.StringLiteral} of ${M.noCoverage} no-coverage mutants`,
    say: 'For no coverage, string literal leads. Thirty-four of the sixty-four.',
    act: (S) => mutatorBars(S, 'No coverage, by mutator', SUM.noCoverageByMutator, M.noCoverage, 'warn'),
  },
  {
    cap: 'Many are default parameters: input = ""',
    say: 'Many of them are default parameters, such as input equals empty string. They only run when a caller leaves the argument out. Cheap to cover, and they rarely matter.',
    act: async (S) => {
      await S('clear');
      await S('term', 'd', 'StringLiteral · NoCoverage · default parameters', 'warn', 'big');
      for (const m of DEFAULT_PARAMS) await S('code', 'd', `${`${m.file}:${m.location.start.line}`.padEnd(16)}${lines(m.file)[m.location.start.line - 1].trim().replace(/\s*\{$/, '').slice(0, 52)}`);
      for (const m of DEFAULT_PARAMS) await S('mark', 'd', `${m.file}:${m.location.start.line}`);
    },
  },
  {
    cap: 'The file tells you where · the mutator tells you what to write',
    say: 'The file tells you where the gap is. The mutator tells you what to write.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>The file: where</h1><h1 style="margin-top:40px">The mutator: what to write</h1>');
    },
  },

  {
    ch: 'Timeouts count as detected',
    cap: `All ${M.timeout} timeouts are in punycode.ts`,
    say: 'All twelve timeouts are in punycode.',
    act: async (S) => {
      await S('clear');
      await S('term', 't', `results/ch3-report/summary.json · ${M.timeout} timeouts`, 'blue', 'fit');
      for (const m of [...TIMEOUTS].sort((a, b) => Number(a.id) - Number(b.id))) await S('code', 't', `#${m.id.padEnd(5)}${`${m.file}:${m.location.start.line}`.padEnd(18)}${m.mutatorName.padEnd(23)}${original(m).replace(/\s+/g, ' ').slice(0, 26)} → ${m.replacement}`);
    },
  },
  {
    cap: `#${M221.id}: the loop body emptied · n never changes · the loop never ends`,
    say: 'Mutant two twenty-one empties the body of this loop. With the body empty, n never changes, so the loop never ends.',
    act: async (S) => {
      await S('clear');
      await S('term', 'l', `subject/src/punycode.ts:${M221.location.start.line} · #${M221.id}`, 'blue', 'big');
      await S('code', 'l', lines('punycode.ts').slice(M221.location.start.line - 2, M221.location.end.line + 1).map((l) => l.trim().length > 70 ? l.trim().slice(0, 70) : l.slice(2)).join('\n'));
      await S('code', 'l', '\nmutant:');
      await showDiff(S, 'l', M221);
    },
  },
  {
    cap: `#${M221.id}: Timeout · counted as detected`,
    say: 'Stryker stops the run, and counts the mutant as detected. A caller would hang, and a hanging test run is a failing one.',
    act: (S) => shot(S, 'm221', 'drawer', true),
  },
  {
    cap: 'A timeout is not a gap: skip them when you triage',
    say: 'So a timeout is not a gap. Skip them when you triage.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>A timeout is not a gap</h1><h2>a caller would hang: the suite noticed</h2><p>skip timeouts when you triage</p>');
    },
  },
  {
    cap: `A rerun on a busy machine: load average ${Math.round(LOAD.loadAverage1m)}`,
    say: 'Timeouts also depend on the machine. I ran the measure again while the machine was busy, with a load average of thirty-two.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>A rerun under load</h1><h2>load average ${Math.round(LOAD.loadAverage1m)}</h2><p>same commit, same config · results/ch3-report-under-load/</p>`);
    },
  },
  {
    cap: `Run 2: ${LOAD.mutants.length} more timeouts · ${LOAD.mutants.filter((m) => m.run1 === 'Survived').length} had survived in run 1 · ${LOAD.mutants.filter((m) => m.run1 === 'Killed').length} had been killed`,
    say: 'In its second Stryker run, nine mutants timed out that had not in the first. Eight had survived, and one had been killed.',
    act: async (S) => {
      await S('clear');
      await S('term', 'u', 'results/ch3-report-under-load/differ.json', 'warn', 'big');
      await S('code', 'u', `${'mutant'.padEnd(9)}${'where'.padEnd(20)}${'mutator'.padEnd(16)}${'run 1'.padEnd(11)}run 2`);
      for (const m of LOAD.mutants) { const x = BY_ID[m.id]; await S('code', 'u', `#${m.id.padEnd(8)}${`${x.file}:${x.location.start.line}`.padEnd(20)}${x.mutatorName.padEnd(16)}${m.run1.padEnd(11)}${m.run2}`); }
      await S('mark', 'u', 'Killed');
    },
  },
  {
    cap: `Score: ${pctTxt(LOAD_SCORES[0])} in run 1 · ${pctTxt(LOAD_SCORES[1])} in run 2 · same code, same tests`,
    say: 'So the score rose, from eighty-two point six, to eighty-three point four percent. Nothing in the code or the tests had changed.',
    act: async (S) => {
      await S('clear');
      await S('term', 'u', 'results/ch3-report-under-load/stryker-1.txt and stryker-2.txt', 'warn', 'big');
      for (const i of [1, 2]) await S('code', 'u', `run ${i}   ${LOAD_LOG(i).split('\n').find((l) => l.startsWith('All files'))!.split('|').slice(0, 3).join('|')}`);
      await S('mark', 'u', 'run 2');
    },
  },
  {
    cap: 'All 9 were static mutants: module-level code that runs once, at load',
    say: 'All nine were static mutants. That is module level code, such as a regex constant, which runs once when the module loads. Stryker runs every test against a static mutant, so they are the slowest to finish.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>All ${LOAD.mutants.length} were static</h1><h2>module-level code, such as a regex constant</h2><p>Stryker runs every test against a static mutant: the slowest to finish</p>`);
    },
  },
  {
    cap: 'The measure compares the 2 runs: it refused to write results',
    say: 'The measure script compares the two runs, and it refused to write results. If the timeout count changes between runs, suspect the machine before the suite.',
    act: async (S) => {
      await S('clear');
      await S('term', 'm', 'scripts/measure-ch3.mjs', 'blue', 'big');
      await S('code', 'm', MEASURE.split('\n').filter((l) => l.startsWith('const differ =') || l.startsWith('if (differ.length)')).join('\n'));
      await S('mark', 'm', 'if (differ.length)');
    },
  },

  {
    ch: 'The survivors that matter',
    cap: 'Rank survivors by what the code promises, not by count',
    say: 'Now the survivors. Rank them by what the code promises, not by count.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>Rank survivors</h1><h2>by what the code promises</h2><p>not by count</p>');
    },
  },
  {
    cap: 'parseQuery promises: __proto__ and constructor keys are ignored',
    say: 'U F O\'s parse query promises to ignore the proto and constructor keys, to prevent prototype pollution.',
    act: async (S) => {
      await S('clear');
      await S('term', 'q', 'subject/src/query.ts', 'blue');
      await S('code', 'q', `${excerpt('query.ts', 42, 49)}\n     ...\n${excerpt('query.ts', 61, 64)}`);
      await S('mark', 'q', 'prototype pollution');
      await S('mark', 'q', 'if (key === "__proto__"');
    },
  },
  {
    cap: `#${M397.id}: the guard replaced with false · covered by ${covered('397')} tests · Survived`,
    say: 'Stryker replaced that guard with false. Thirty-eight tests ran the line, and every one of them still passed.',
    act: (S) => shot(S, 'm397', 'drawer', true),
  },
  {
    cap: 'No test sends a __proto__ or constructor key',
    say: 'Without the guard, proto comes back as a key in the result. No test sends either key, so nothing checks that promise.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>${covered('397')} tests ran the guard</h1><h2>none sends a <span class="mono">__proto__</span> or <span class="mono">constructor</span> key</h2><p>so nothing checks the promise in the doc comment</p>`);
    },
  },

  {
    ch: 'Same gap, two statuses',
    cap: `Line 62: ${LINE62.length} mutants · ${count(LINE62, 'Killed')} killed · ${count(LINE62, 'Survived')} survived · ${count(LINE62, 'NoCoverage')} no coverage`,
    say: 'Line sixty-two holds ten mutants. Three were killed, six survived, and one has no coverage. So seven went undetected.',
    act: async (S) => {
      await S('clear');
      await S('term', 'l', 'subject/src/query.ts:62 · every mutant on the line', 'warn', 'fit');
      const byStatus = { Killed: 0, Survived: 1, NoCoverage: 2 } as Record<string, number>;
      for (const m of [...LINE62].sort((a, b) => byStatus[a.status] - byStatus[b.status] || Number(a.id) - Number(b.id))) await S('code', 'l', `#${m.id.padEnd(5)}${m.status.padEnd(12)}${m.mutatorName.padEnd(22)}${original(m).replace(/\s+/g, ' ').slice(0, 30).padEnd(31)}→ ${m.replacement.length > 24 ? `${m.replacement.slice(0, 23)}…` : m.replacement}`);
      for (const m of undetected(LINE62)) await S('mark', 'l', `#${m.id.padEnd(5)}${m.status}`);
    },
  },
  {
    cap: `#${M405.id}: { continue; } emptied · NoCoverage, not Survived`,
    say: 'Next, mutant four oh five empties the body of the guard. Its status is no coverage, not survived.',
    act: (S) => shot(S, 'm405', 'drawer', true),
  },
  {
    cap: 'The condition runs for every key · the body never runs',
    say: 'Both point at the same gap. The condition runs for every key, so the tests cover it. The body never runs, so they do not.',
    act: async (S) => {
      await S('clear');
      await S('term', 'g', 'subject/src/query.ts', 'blue', 'big');
      await S('code', 'g', excerpt('query.ts', 61, 64));
      await S('code', 'g', `\n#${M397.id} condition   covered by ${covered('397')} tests   ${M397.status}\n#${M405.id} body        covered by ${covered('405')} tests    ${M405.status}`);
      await S('mark', 'g', `#${M397.id} condition`);
      await S('mark', 'g', `#${M405.id} body`);
    },
  },
  {
    cap: 'A cluster of statuses on one line is one gap: write one test, not seven',
    say: 'When one line holds a cluster like this, read it as one gap. Write one test, not seven.',
    act: async (S) => {
      await S('clear');
      await S('term', 's', 'snippets/gaps.test.ts', 'pass', 'big');
      const t = GAPS_TEST.split('\n');
      const i = t.findIndex((l) => l.startsWith("it('drops __proto__"));
      await S('code', 's', t.slice(i, i + 3).join('\n'));
    },
  },
  {
    cap: `Passes on ufo · fails with #${M397.id} in place`,
    say: 'It passes on U F O as it is. With mutant three ninety-seven in place, it fails, because proto comes back in the result.',
    act: async (S) => {
      await S('clear');
      await S('term', 'r', 'npm run verify:snippets · results/ch3-report/snippets.json', 'warn', 'big');
      await S('code', 'r', `ufo        ${SNIP397.original.status}\n#${M397.id}       ${SNIP397.mutated.status}\n\n${SNIP397.mutated.error.replace(' to deeply', '\n  to deeply')}`);
      await S('mark', 'r', `#${M397.id}`);
    },
  },

  {
    ch: 'A one-sided test table',
    cap: 'isScriptProtocol: can this protocol run script?',
    say: 'The second survivor worth a test. The function is script protocol checks if a protocol, such as javascript colon, can run script.',
    act: async (S) => {
      await S('clear');
      await S('term', 'u', 'subject/src/utils.ts', 'blue', 'big');
      await S('code', 'u', excerpt('utils.ts', 106, 108));
    },
  },
  {
    cap: `#${M595.id}: the whole expression → true · covered by ${covered('595')} tests · Survived`,
    say: 'Stryker replaced the whole expression with true. It survived, and six tests cover it.',
    act: (S) => shot(S, 'm595', 'drawer', true),
  },
  {
    cap: `All ${SP_CASES.length} test cases expect true`,
    say: 'All six test cases expect true. So a function that always says true passes every one.',
    act: async (S) => {
      await S('clear');
      await S('term', 't', 'subject/test/utilities.test.ts', 'blue', 'big');
      const t = UTIL_TEST.split('\n');
      const i = t.findIndex((l) => l.startsWith('describe("isScriptProtocol"'));
      await S('code', 't', t.slice(i, i + 9).join('\n'));
      for (const c of ['"blob:"', '"data:"', '"javascript:"', '"javaScript:"', '"vbscript:"', '"\\0vbscript:"']) await S('mark', 't', `input: ${c}`);
    },
  },
  {
    cap: 'The doc comment shows "https://example.com" → false · no test checks false',
    say: 'The doc comment shows a normal web address returning false. No test checks a false result.',
    act: async (S) => {
      await S('clear');
      await S('term', 'd', 'subject/src/utils.ts · the doc comment', 'blue', 'big');
      await S('code', 'd', lines('utils.ts').filter((l) => l.includes('isScriptProtocol("')).map((l) => l.replace(/^ \* /, '')).join('\n'));
      await S('mark', 'd', '// false');
    },
  },
  {
    cap: 'The mutant fails safe · the test table has only one side',
    say: 'The mutant fails safe, since it flags every protocol. The gap is that the test table only has one side.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>One-sided test table</h1><h2>every case expects <span class="mono g">true</span></h2><p>a mutant that always says true passes all of them</p>');
    },
  },
  {
    cap: `One false case: passes on ufo · fails with #${M595.id} in place`,
    say: 'One false case closes it. With the mutant in place, it fails: expected true to be false.',
    act: async (S) => {
      await S('clear');
      await S('term', 'r', 'snippets/gaps.test.ts · results/ch3-report/snippets.json', 'pass');
      const t = GAPS_TEST.split('\n');
      const i = t.findIndex((l) => l.startsWith("it('https:"));
      await S('code', 'r', t.slice(i, i + 3).join('\n') + '\n ');
      await S('code', 'r', `ufo        ${SNIP595.original.status}\n#${M595.id}       ${SNIP595.mutated.status}\n\n${SNIP595.mutated.error.replace(' // ', '\n  // ')}`);
      await S('mark', 'r', `#${M595.id}`);
    },
  },

  {
    ch: 'The survivors to leave',
    cap: `#${M95.id}: the ? removed from a regex · covered by ${covered('95')} tests · Survived`,
    say: 'Some survivors are worth leaving. Mutant ninety-five removes a question mark from a regex, in the parse file. A hundred and four tests cover it, and it survived.',
    act: (S) => shot(S, 'm95', 'drawer', true),
  },
  {
    cap: 'Without the ?, "" instead of undefined · path = "" turns both into ""',
    say: 'Without the question mark, an empty match gives an empty string, instead of undefined. The default, path equals empty string, turns both into the same value.',
    act: async (S) => {
      await S('clear');
      await S('term', 'p', `subject/src/parse.ts:${M95.location.start.line} · #${M95.id}`, 'blue', 'big');
      await showDiff(S, 'p', M95);
      await S('code', 'p', '\nwith the ?      path: undefined → default ""\nwithout the ?   path: ""');
      await S('mark', 'p', 'path = ""');
    },
  },
  {
    cap: 'An equivalent mutant: the same result for every input · no test can kill it',
    say: 'So the result is the same, for every input. That is an equivalent mutant. No test can kill it, and a hundred percent is not always reachable.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>Equivalent mutant</h1><h2>the same result for every input</h2><p>no test can kill it · 100% is not always reachable</p>');
    },
  },
  {
    cap: 'Mark it with a Stryker disable comment and the reason',
    say: 'You can mark it with a Stryker disable comment, and the reason, so the next reader skips it.',
    act: async (S) => {
      await S('clear');
      await S('term', 'p', 'subject/src/parse.ts · a disable comment, with the reason', 'blue', 'big');
      await S('code', 'p', `// Stryker disable next-line Regex: equivalent, path defaults to ""\n${lines('parse.ts')[M95.location.start.line - 1].trim()}`);
      await S('mark', 'p', 'Stryker disable');
    },
  },
  {
    cap: `#${M258.id}: the surrogate-pair check → true · covered by ${covered('258')} tests · Survived`,
    say: 'Mutant two fifty-eight looks like a gap, and mostly is not. It replaces the surrogate pair check in punycode with true.',
    act: async (S) => {
      await S('clear');
      await S('term', 'p', `subject/src/punycode.ts:${M258.location.start.line} · #${M258.id}`, 'blue', 'big');
      await showDiff(S, 'p', M258);
    },
  },
  {
    cap: `toASCII on ${SNIP.mutant258.inputs.length} inputs · emoji and accented domains: the same output`,
    say: 'An emoji domain seems the obvious test. I ran to ASCII on seven inputs, with the original and the mutant. Emoji and accented domains gave the same output.',
    act: async (S) => {
      await S('clear');
      await S('term', 'a', 'results/ch3-report/snippets.json · toASCII', 'blue', 'big');
      const show = (s: string) => s.replace(/[\ud800-\udfff]/gu, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
      await S('code', 'a', `${'input'.padEnd(16)}${'original'.padEnd(20)}mutant`);
      for (const x of SNIP.mutant258.inputs) await S('code', 'a', `${show(x.input).padEnd(16)}${x.original.padEnd(20)}${x.mutated}`);
      for (const x of ['münchen.de', 'i❤.ws', '😀.example', 'a😀b.com']) await S('mark', 'a', x);
    },
  },
  {
    cap: 'Only a lone low surrogate after a character differs: malformed UTF-16',
    say: 'Only one differed. A lone low surrogate after another character, which is malformed text. A test for it would test punycode, not U F O.',
    act: (S) => S('mark', 'a', 'a\\udc00.com'),
  },

  {
    ch: 'What did not work',
    cap: `"Killing tests": ${RUN_TESTS[0].tests.killing} in run 1 · ${RUN_TESTS[1].tests.killing} in run 2`,
    say: 'Three things that did not work. The first summary had a count of killing tests, from the report\'s tests view. The two runs gave a hundred and sixty-eight, and a hundred and seventy.',
    act: async (S) => {
      await S('clear');
      await S('term', 'e', 'results/ch3-report/env.json · runs', 'warn', 'big');
      for (const [i, r] of RUN_TESTS.entries()) await S('code', 'e', `run ${i + 1}   score ${r.score}   killing tests ${r.tests.killing}`);
      await S('mark', 'e', 'run 2');
    },
  },
  {
    cap: 'Stryker stops at the first failing test · only stable numbers stay',
    say: 'Stryker stops at the first failing test for each mutant, so which test gets the kill can change between runs. The statuses did not change. The summary now keeps only the stable numbers.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>Which test kills a mutant</h1><h2>can change between runs</h2><p>Stryker stops at the first failing test · the statuses did not change</p>');
    },
  },
  {
    cap: `Tests view: ${SUM.reportTests} tests · Vitest runs ${SUM.tests}`,
    say: 'Second, the tests view lists four hundred and eighty-seven tests, but Vitest runs four hundred and eighty-nine. Stryker keys tests by their full name, and two pairs of U F O\'s tests share a name.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>${SUM.reportTests} ≠ ${SUM.tests}</h1><h2>Stryker keys tests by their full name</h2><p>two pairs of ufo's tests share a name</p>`);
    },
  },
  {
    cap: `My first note: an emoji test kills #${M258.id} · running it showed it does not`,
    say: 'And my first note for mutant two fifty-eight said an emoji test would kill it. Running the mutant showed that it would not.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>Run the mutant</h1><h2>before you write the test for it</h2><p>my first note on #${M258.id} was wrong</p>`);
    },
  },

  {
    ch: 'Limits',
    cap: "One library · one commit · Stryker's default mutators",
    say: 'The limits. One library, one commit, and Stryker\'s default mutators. The score belongs to this suite at this commit, not to U F O in general.',
    act: async (S) => {
      await S('clear');
      await S('card', `<h1>Limits</h1><ul><li><b>-</b>one library, one commit<span>${SUM.subject.repo} at ${SUM.subject.sha.slice(0, 7)}</span></li><li><b>-</b>Stryker's default mutators</li><li><b>-</b>the score belongs to this suite at this commit<span>not to ufo in general</span></li></ul>`);
    },
  },

  {
    ch: 'Try it',
    cap: 'Clone it, install, and run the chapter 3 measure',
    say: 'To try it, clone the repository, install, and run the chapter three measure. It runs U F O\'s suite, runs Stryker twice, fails if any status differs, and writes the results folder.',
    act: async (S) => {
      await S('clear');
      await S('term', 'a', 'your terminal', 'pass', 'big');
      await S('type', 'a', 'git clone https://github.com/qa-gary-parker/poc-mutation-testing-ufo');
      await S('type', 'a', 'npm ci');
      await S('type', 'a', 'npm run measure:ch3');
    },
  },
  {
    cap: 'CI: check the copy · run the measure · fail if the summary changes',
    say: 'A GitHub Actions workflow checks the copy against U F O at the pinned commit, runs the measure, and fails if the summary changes.',
    act: async (S) => {
      await S('clear');
      await S('term', 'w', '.github/workflows/measure.yml', 'blue', 'dense fit');
      await S('code', 'w', WORKFLOW.slice(WORKFLOW.indexOf('    steps:')).replace(/^ {4}/gm, '').trimEnd());
      await S('mark', 'w', 'diff -r /tmp/ufo/src');
      await S('mark', 'w', 'npm run measure:ch3');
      await S('mark', 'w', 'git diff --exit-code');
    },
  },
  {
    cap: 'Every number here comes from results/ch3-report',
    say: 'Every number in this video comes from those results. Here is the summary: one thousand and eleven mutants, eight hundred and twenty-three killed, and twelve timeouts.',
    act: async (S) => {
      await S('clear');
      await S('term', 'j', 'results/ch3-report/summary.json · mutation', 'blue');
      await S('code', 'j', JSON.stringify(M, null, 2));
      await S('mark', 'j', '"total"');
      await S('mark', 'j', '"killed"');
      await S('mark', 'j', '"timeout"');
    },
  },

  {
    ch: 'How I would read one',
    cap: '1. Read the two scores per file first',
    say: 'How would I read a report like this? One. Read the two scores per file first. A wide gap needs a test that runs the code. A narrow gap needs a sharper assertion.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>How I would read one</h1><ul id="todo"><li><b>1</b>the two scores per file<span>wide gap: a test that runs the code · narrow gap: a sharper assertion</span></li></ul>');
    },
  },
  {
    cap: '2. Check what each file is · vendored or minified code goes last',
    say: 'Two. Check what each file is. Vendored or minified code goes last.',
    act: (S) => S('append', '#todo', '<li><b>2</b>what each file is<span>vendored or minified code goes last</span></li>'),
  },
  {
    cap: '3. The mutator, then the line · a cluster on one line is one gap',
    say: 'Three. Read the mutator, then the line. A cluster on one line is one gap, and one test.',
    act: (S) => S('append', '#todo', '<li><b>3</b>the mutator, then the line<span>a cluster on one line: one gap, one test</span></li>'),
  },
  {
    cap: '4. Skip timeouts · if their count moves between runs, suspect the machine',
    say: 'Four. Skip timeouts. If their count changes between runs, suspect the machine.',
    act: (S) => S('append', '#todo', '<li><b>4</b>skip timeouts<span>a count that moves between runs: suspect the machine</span></li>'),
  },
  {
    cap: '5. Rank survivors by what the code promises · mark the equivalent ones',
    say: 'Five. Rank survivors by what the code promises. Mark the equivalent ones, with a reason, and move on.',
    act: (S) => S('append', '#todo', '<li><b>5</b>rank survivors by what the code promises<span>mark equivalent mutants, with the reason</span></li>'),
  },
  {
    cap: 'Mutation Testing for the AI Era · chapter 3 of the series',
    say: 'This is chapter three of mutation testing for the AI era. Chapter one shows why coverage misses gaps like these. Chapter two runs the same check, on tests an AI agent wrote. Both are linked in the description.',
    act: async (S) => {
      await S('clear');
      await S('card', '<h1>Mutation Testing for the AI Era</h1><ul><li><b>1</b>why coverage misses these gaps<span>garyparker.dev/blog/coverage-vs-mutation-score</span></li><li><b>2</b>the same check, on tests an AI agent wrote<span>garyparker.dev/blog/mutation-testing-ai-generated-tests</span></li><li><b>3</b>reading a mutation report<span>this video</span></li></ul>');
    },
  },
];

const END_SECONDS = 10;
const END_SAY = 'The pinned copy of U F O, the raw reports, and the write-up are linked in the description.';

test('record the walkthrough', async ({ browser }, testInfo) => {
  const says = [...steps.map((s) => s.say), END_SAY];
  let clips = says.map(speech);
  if (NARRATE_CHECK && !FAST) {
    const tsv = path.join(outDir, 'narration-pre.tsv');
    fs.writeFileSync(tsv, says.map((s) => `0\t${s}`).join('\n') + '\n');
    execFileSync(NARRATE_CHECK, [tsv, path.join(outDir, 'audio'), VOICE, SPEED, '4'], { stdio: 'inherit' });
    clips = says.map(speech);
  }
  if (PLAN) {
    // The same timing as an HQ recording whose actions fit inside the narration
    let t = 0.4;
    const tsv: string[] = [];
    const chapters: string[] = [];
    for (const [i, step] of steps.entries()) {
      if (step.ch) chapters.push(`${chapters.length ? `${Math.floor(t / 60)}:${String(Math.floor(t) % 60).padStart(2, '0')}` : '0:00'} ${step.ch}`);
      tsv.push(`${t.toFixed(2)}\t${step.say}`);
      t += clips[i].seconds + (steps[i + 1]?.ch || i === steps.length - 1 ? GAP_OUT : GAP_IN) / 1000;
    }
    tsv.push(`${t.toFixed(2)}\t${END_SAY}`);
    fs.writeFileSync(path.join(outDir, 'narration.tsv'), tsv.join('\n') + '\n');
    fs.writeFileSync(path.join(outDir, 'chapters.txt'), chapters.join('\n') + '\n');
    console.log(`predicted ${(t + END_SECONDS).toFixed(1)} s\n${chapters.join('\n')}`);
    return;
  }
  SHOTS = await reportShots(browser);
  const viewport = testInfo.project.use.viewport!;
  const context = await browser.newContext(HQ
    ? { viewport, deviceScaleFactor: 2 }
    : { viewport, recordVideo: { dir: testInfo.outputDir, size: viewport } });
  const page: Page = await context.newPage();
  const frames: { t: number; file: string }[] = [];
  const frameDir = path.join(outDir, 'hq-frames');
  let cdp: Awaited<ReturnType<typeof context.newCDPSession>> | undefined;
  if (HQ && !FAST) {
    fs.rmSync(frameDir, { recursive: true, force: true });
    fs.mkdirSync(frameDir, { recursive: true });
    cdp = await context.newCDPSession(page);
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const file = path.join(frameDir, `${String(frames.length).padStart(6, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      frames.push({ t: metadata.timestamp! * 1000, file });
      cdp!.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
  }
  await page.goto('file://' + path.join(here, 'stage.html'));
  await page.evaluate(() => document.fonts.ready);
  const S: Stage = (fn, ...args) => page.evaluate(([f, a]) => (window as any).S[f as string](...(a as unknown[])), [fn, args] as const);
  // Every report screenshot is decoded before the take, so none appears late
  await page.evaluate((srcs) => Promise.all(srcs.map((s) => { const i = new Image(); i.src = s; return i.decode(); })), Object.values(SHOTS).map((s) => s.file));

  if (cdp) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1 });
  const start = Date.now();
  const at = () => (Date.now() - start) / 1000;
  const cues: { at: number; wav: string; say: string }[] = [];
  const chapters: string[] = [];
  let chapter = 0;
  // A system sleep freezes the take but not the clock, which leaves a silent gap in the video: fail the take instead
  let tick = Date.now();
  let stalled = 0;
  const watch = setInterval(() => { stalled = Math.max(stalled, Date.now() - tick); tick = Date.now(); }, 250).unref();
  const noStall = (where: string) => {
    if (stalled > 10000) throw new Error(`the take stalled ${(stalled / 1000).toFixed(1)} s at ${where} (system sleep?): record again`);
  };
  if (FAST) {
    fs.rmSync(path.join(outDir, 'frames'), { recursive: true, force: true });
    fs.mkdirSync(path.join(outDir, 'frames'), { recursive: true });
  }
  await page.waitForTimeout(400);
  const wrapped: string[] = [];
  for (const [i, step] of steps.entries()) {
    if (step.ch) {
      await S('chapter', ++chapter, step.ch);
      const t = Math.floor(at());
      chapters.push(`${chapter === 1 ? '0:00' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`} ${step.ch}`);
    }
    const began = Date.now();
    cues.push({ at: at(), wav: clips[i].wav, say: step.say });
    await S('caption', step.cap);
    if (await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('cap')!); return r.getClientRects().length > 1; })) wrapped.push(`step ${i + 1}: ${step.cap}`);
    await S('fresh');
    await step.act?.(S, page);
    const gap = HQ ? (steps[i + 1]?.ch || i === steps.length - 1 ? GAP_OUT : GAP_IN) : GAP;
    await page.waitForTimeout(Math.max(HOLD, clips[i].seconds * 1000 + gap - (Date.now() - began)));
    noStall(`step ${i + 1}`);
    if (FAST) {
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(outDir, 'frames', `${String(i + 1).padStart(2, '0')}.png`) });
    }
  }
  if (wrapped.length) throw new Error(`captions wider than one line:\n${wrapped.join('\n')}`);
  await S('end', [
    ['write-up', 'garyparker.dev/blog/\nreading-a-mutation-report'],
    ['source', 'github.com/qa-gary-parker/\npoc-mutation-testing-ufo'],
  ], `unjs/ufo · ${M.total} mutants · ${UNDETECTED} undetected · ${pctTxt(M.score)} mutation score`);
  cues.push({ at: at(), wav: clips[steps.length].wav, say: END_SAY });
  if (FAST) {
    await page.screenshot({ path: path.join(outDir, 'frames', 'end.png') });
    await context.close();
    return;
  }
  await page.waitForTimeout(END_SECONDS * 1000);
  noStall('the end card');
  clearInterval(watch);
  const length = at();

  const webm = path.join(outDir, 'walkthrough.webm');
  let videoIn: string[];
  if (HQ) {
    await cdp!.send('Page.stopScreencast');
    await context.close();
    // Frames arrive only when the page changes: hold each until the next one.
    const list = frames.map((f, i) => {
      const end = i + 1 < frames.length ? frames[i + 1].t : start + length * 1000;
      return `file '${f.file}'\nduration ${(Math.max(1, end - Math.max(f.t, start)) / 1000).toFixed(4)}`;
    });
    const concat = path.join(frameDir, 'list.txt');
    fs.writeFileSync(concat, list.join('\n') + `\nfile '${frames[frames.length - 1].file}'\n`);
    const firstAt = Math.max(0, (frames[0].t - start) / 1000);
    videoIn = ['-f', 'concat', '-safe', '0', '-i', concat];
    if (firstAt > 0.01) videoIn = ['-itsoffset', firstAt.toFixed(3), ...videoIn];
  } else {
    const video = page.video()!;
    await context.close();
    await video.saveAs(webm);
    videoIn = ['-i', webm];
  }
  fs.writeFileSync(path.join(outDir, 'chapters.txt'), chapters.join('\n') + '\n');
  fs.writeFileSync(path.join(outDir, 'narration.tsv'), cues.map((c) => `${c.at.toFixed(2)}\t${c.say}`).join('\n') + '\n');

  const inputs = cues.flatMap((c) => ['-i', c.wav]);
  const delays = cues.map((c, i) => `[${i + 1}:a]adelay=${Math.round(c.at * 1000)}:all=1[a${i}]`).join(';');
  const mix = cues.map((_, i) => `[a${i}]`).join('');
  // HQ voice chain: rumble cut, less boxiness, presence, de-ess, gentle compression, faint room tone, -14 LUFS (YouTube)
  const voice = HQ
    ? 'highpass=f=80,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1.2:g=2.5,deesser=i=0.4,acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2'
    : 'anull';
  const room = HQ ? `;anoisesrc=colour=brown:amplitude=0.0035:sample_rate=48000:duration=${length.toFixed(3)},lowpass=f=3000[room]` : '';
  const voiceMix = `${mix}amix=inputs=${cues.length}:normalize=0:duration=longest,apad,${voice}`;
  const audio = HQ
    ? `${delays}${room};${voiceMix}[v];[v][room]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1:LRA=11[aout]`
    : `${delays};${voiceMix},loudnorm=I=-16:TP=-1.5:LRA=11[aout]`;
  const video = HQ ? ['-vf', 'fps=30', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-tune', 'stillimage'] : ['-c:v', 'libx264', '-crf', '20', '-preset', 'medium'];
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...videoIn, ...inputs,
    '-filter_complex', audio,
    '-map', '0:v', '-map', '[aout]', ...video, '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', length.toFixed(3), '-movflags', '+faststart', path.join(outDir, 'walkthrough.mp4')]);
  if (HQ) {
    const LIMIT = 'alimiter=limit=0.5:attack=3:release=60:level=false';
    // Loudness passes: measure the mix, then apply linear gain to -14 LUFS / -1 dBTP.
    // One pass can leave the AAC true peak above -0.9 dBFS; a second pass brings it under.
    const mp4 = path.join(outDir, 'walkthrough.mp4');
    const tmp = path.join(outDir, 'walkthrough.pre-loudnorm.mp4');
    for (let pass = 0; pass < 2; pass++) {
      fs.renameSync(mp4, tmp);
      const err = spawnSync('ffmpeg', ['-hide_banner', '-i', tmp, '-af', `${LIMIT},loudnorm=I=-14:TP=-1:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const m = JSON.parse(err.slice(err.lastIndexOf('{'), err.lastIndexOf('}') + 1));
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', tmp, '-c:v', 'copy', '-af',
        `${LIMIT},loudnorm=I=-14:TP=-1:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`,
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', mp4]);
      fs.rmSync(tmp);
    }
  }
  console.log(`walkthrough.mp4 ${length.toFixed(1)} s, ${cues.length} lines, ${clips.reduce((a, l) => a + l.seconds, 0).toFixed(1)} s of speech`);
  console.log(chapters.join('\n'));
});
