// Chapter 7: `fetch <id>` builds tasks/ch7/<id>/ from an upstream ufo PR and proves the revert applies and the suite stays green.
// `check <id>` repeats only the proof.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { applyPatch, makeTaskClone, taskDir } from './ch7-lib.mjs';
import { readJson } from './report-lib.mjs';

const TASKS = {
  filterQuery: { pr: 287, issue: 230 },
  withProtocol: {
    pr: 242,
    issue: 241,
    swap: { replaces: 'unjs/ufo#212 withoutHost', reason: 'Reverse-applying #212 fails on the pin: a later upstream edit changed the withoutHost doc comment. The next candidate, #193 (withFragment), fails the same way; #199 is not a pull request. #242 reverses cleanly and the reverted suite passes.' },
  },
  withoutBase: { pr: 335, issue: null },
};

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const api = (path, accept) => gh(['api', ...(accept ? ['-H', `Accept: ${accept}`] : []), `repos/unjs/ufo/${path}`]);
const stripComments = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();

// Keep only src/ and test/ sections, mapped under subject/. README changes are not part of the task.
const mapDiff = (diff) =>
  diff
    .split(/^(?=diff --git )/m)
    .filter((s) => /^diff --git a\/(src|test)\//.test(s))
    .map((s) => s.replace(/^(diff --git |--- |\+\+\+ ).*$/gm, (line) => line.replace(/\b([ab])\/(src|test)\//g, '$1/subject/$2/')))
    .join('');

function check(id) {
  const dir = makeTaskClone(id);
  try {
    const start = Date.now();
    const res = execFileSync('npx', ['vitest', 'run', '--config', 'vitest.ch6.config.ts'], { cwd: dir, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
    const tests = Number(res.match(/Tests\s+(\d+) passed/)?.[1]);
    return { revertApplies: true, suitePasses: true, tests, seconds: Math.round((Date.now() - start) / 100) / 10 };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const [cmd, id] = process.argv.slice(2);
if (!TASKS[id] || !['fetch', 'check'].includes(cmd)) throw new Error('usage: ch7-task.mjs <fetch|check> <id>');
const dir = taskDir(id);

if (cmd === 'fetch') {
  const { pr, issue, swap } = TASKS[id];
  const meta = JSON.parse(api(`pulls/${pr}`));
  const human = mapDiff(api(`pulls/${pr}`, 'application/vnd.github.diff'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'human.patch'), human);
  // revert.patch is human.patch reversed, made by git against the pin so it applies cleanly as a plain patch
  const scratch = makeTaskClone(id, false, { skipRevert: true });
  try {
    applyPatch(scratch, human, { reverse: true });
    const reverse = execFileSync('git', ['diff', '--no-color'], { cwd: scratch, encoding: 'utf8' });
    writeFileSync(join(dir, 'revert.patch'), reverse);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  const parts = [`# ${meta.title}`, '', stripComments(meta.body ?? '')];
  if (issue) {
    const i = JSON.parse(api(`issues/${issue}`));
    parts.push('', `## Linked issue: ${i.title}`, '', stripComments(i.body ?? ''));
  }
  writeFileSync(join(dir, 'task.md'), `${parts.join('\n')}\n`);
  writeFileSync(join(dir, 'upstream.json'), `${JSON.stringify({ id, repo: 'unjs/ufo', pr, issue, title: meta.title, mergeSha: meta.merge_commit_sha, mergedAt: meta.merged_at, ...(swap && { swap }) }, null, 2)}\n`);
}

const proof = check(id);
const meta = readJson(join(dir, 'upstream.json'));
writeFileSync(join(dir, 'upstream.json'), `${JSON.stringify({ ...meta, ...proof }, null, 2)}\n`);
console.log(`${id}: PR #${meta.pr} reverts cleanly, suite on the reverted subject passes (${proof.tests} tests)`);
