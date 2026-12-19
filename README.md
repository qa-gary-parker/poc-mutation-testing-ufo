# poc-mutation-testing-ufo

StrykerJS on a real open-source library: [unjs/ufo](https://github.com/unjs/ufo) at a pinned commit, with its own test suite unchanged. Each chapter of [Mutation Testing for the AI Era](https://garyparker.dev/mutation-testing) that uses ufo keeps its results in `results/<chapter>/`.

## Chapter 3: reading a mutation report

Write-up: [Reading a mutation report](https://garyparker.dev/blog/reading-a-mutation-report).

**The question:** a mutation report gives one score and a long list of mutants. What does each status mean, and which survivors should you read first?

**The answer:** 82.59% on both runs. 176 of 1011 mutants are undetected: 112 survived and 64 have no coverage. Survivors in an OSS subject are suite gaps, not bugs. Each one is a change to the code that no test noticed.

| Mutants | Killed | Timeout | Survived | No coverage | Errors | Mutation score | Score of covered code |
|---|---|---|---|---|---|---|---|
| 1011 | 823 | 12 | 112 | 64 | 0 | 82.59% | 88.17% |

| File | Mutants | Killed | Timeout | Survived | No coverage | Score |
|---|---|---|---|---|---|---|
| src/encoding.ts | 43 | 41 | 0 | 1 | 1 | 95.35% |
| src/parse.ts | 150 | 129 | 0 | 6 | 15 | 86% |
| src/punycode.ts | 180 | 121 | 12 | 28 | 19 | 73.89% |
| src/query.ts | 78 | 67 | 0 | 9 | 2 | 85.9% |
| src/url.ts | 90 | 68 | 0 | 8 | 14 | 75.56% |
| src/utils.ts | 470 | 397 | 0 | 60 | 13 | 84.47% |

- Survived by mutator: ConditionalExpression 41, StringLiteral 19, Regex 14, EqualityOperator 11, LogicalOperator 10, and 17 more across 6 mutators.
- No coverage by mutator: StringLiteral 34, then 30 across 7 mutators.
- All 12 timeouts are in `src/punycode.ts`. Stryker counts a timeout as detected: the mutant made the code loop for ever.
- Mutants worth reading:
  - #595 `utils.ts:107`, Survived: `isScriptProtocol` mutated to always return `true`. Every test case expects `true`.
  - #397 `query.ts:62`, Survived: the `__proto__` / `constructor` guard turned off. No test sends those keys.
  - #405 `query.ts:62`, NoCoverage: the same guard's body. Same gap as #397, different status. That line has 6 survivors and 1 no-coverage mutant.
  - #95 `parse.ts:78`, Survived: an equivalent mutant. No test can kill it.
  - #258 `punycode.ts:51`, Survived: the surrogate-pair check mutated to `true`. Only malformed input (a lone low surrogate after another character) gives a different result.
  - #221 `punycode.ts:21`, Timeout: an empty loop body never ends.
- Every timeout and the full examples: [`results/ch3-report/summary.md`](results/ch3-report/summary.md). The Stryker HTML report: `results/ch3-report/mutation.html`.

Limits: one library, one commit, Stryker's default mutators. The score is for this suite at this commit, not for ufo in general.

## Chapter 4: killing survivors without chasing the score

Write-up: [Killing survivors without chasing the score](https://garyparker.dev/blog/killing-survivors-without-chasing-the-score).

**The question:** which of the 176 undetected mutants deserve a test, and how many mutants does each new test kill?

**The answer:** 31 tests in ufo's own style detect 62 more mutants: 2 per test added. One test kills 1 to 8, and some mutants die to more than one test. The score goes from 82.59% to 88.72%. The other 114 stay undetected on purpose: 67 are accepted with a reason, and 47 are in the vendored `src/punycode.ts`, out of scope.

| | Mutants | Killed | Timeout | Survived | No coverage | Mutation score | Score of covered code |
|---|---|---|---|---|---|---|---|
| Before (ufo's suite) | 1011 | 823 | 12 | 112 | 64 | 82.59% | 88.17% |
| After (+ `kills/`) | 1011 | 881 | 16 | 59 | 55 | 88.72% | 93.83% |

- The tests are in `kills/`. They import `"../src"` like ufo's own tests, so each file drops into ufo's `test/` unchanged. `subject/` stays identical to upstream.
- Accepted: 20 equivalent (no test can tell them apart from the original), 25 low value, and 22 in `src/url.ts`, whose `$URL` and `createURL` are deprecated upstream.
- Low value means the only test that kills the mutant would pin odd behaviour, not a contract. Examples:
  - #933: `resolveURL` returns the base unchanged when there is nothing to resolve. Without that fast path, the slow path rebuilds the base: `HTTP://a.com/x` comes back as `http://a.com/x`, and `mailto:a@b.com` as `//`. A test would pin what `resolveURL` does with no segments.
  - #70: `parseURL` turns a URL without `//`, such as `mailto:a@b.com`, into all-empty fields.
- Timeouts went from 12 to 16. Four `punycode.ts` mutants (#323, #325, #359, #369) went from Killed to Timeout. This chapter runs Stryker with `disableBail`, so it runs every covering test instead of stopping at the first failure. Both statuses count as detected.
- Each mutant with its reason, and each test with the mutants it kills: [`results/ch4-kills/summary.md`](results/ch4-kills/summary.md).

Limits: same subject, mutators and commit as chapter 3. Each run takes the CI runner 395 to 407 seconds, because `disableBail` runs every covering test.

## Chapter 5: mutation testing in CI without the bill

**The question:** a full run takes minutes. How much of that can a pull request skip, and what stops a weak PR from merging?

**The answer:** an incremental run takes 4.5-6.8 s. A full run takes 70.5-107.4 s on the same runners. On each runner, incremental is 15.67-16.17 times faster than full, and changed files is 8.1-8.26 times faster. Incremental gave the same detected or undetected verdict as a full run for every mutant, in all 3 runs.

| Mode | Wall time | Mutants tested | Mutants reused | Score |
|---|---|---|---|---|
| full | 70.5-107.4 s | 1011 | 0 | 82.59% |
| incremental | 4.5-6.8 s | 7 | 1004 | 82.59% |
| changed files | 8.7-13 s | 78 | 0 | 85.9% |

- StrykerJS 10.1.1, Vitest 4.1.5, Node v24.14.1, ufo at `f06c800`. 3 runs per mode, one per GitHub-hosted runner (Linux x64, 4 CPUs). The 3 runners had 3 CPU models (AMD EPYC 9V45, 9V74, 7763), which is why full spans 70.5 to 107.4 s. Compare modes within a run, not across runs.
- The changed files score, 85.9%, is for `query.ts` only (78 mutants).
- A cold PR run with no baseline cache takes the full-run time: it tests all 1011 mutants ([`results/ch5-workflow/pr-cold.log`](results/ch5-workflow/pr-cold.log)).
- Per run and per mode: [`results/ch5-ci/summary.md`](results/ch5-ci/summary.md).
- The gate failing at `break` 90, and log lines from a cold and a warm pull request run: [`results/ch5-ci/gate-and-pr-runs.md`](results/ch5-ci/gate-and-pr-runs.md).

Three modes, all on ufo's own suite at `f06c800` with Stryker 10.1.1 ([`stryker.ch5.config.mjs`](stryker.ch5.config.mjs)):

- Full: `--incremental --force` runs every mutant and rebuilds the baseline file.
- Incremental: `--incremental` reuses the baseline's result for every mutant whose code and covering tests did not change.
- Changed files: `--mutate <files>` mutates only the files a PR changed, and reuses nothing.

The gate is `thresholds.break: 80`. Stryker exits 1 when the score is below it. The baseline score is 82.59%, so 80 leaves 2.59 points of room. With `--mutate`, the score is for the changed files only.

With `break` at 90 ([`stryker.ch5-gate.config.mjs`](stryker.ch5-gate.config.mjs)), a local run scored 82.99% and exited 1: [`results/ch5-gate/`](results/ch5-gate/).

- [`mutation.yml`](.github/workflows/mutation.yml): on a pull request, restores the baseline from the cache that the nightly run saved on `main`, runs incremental, then runs changed files. Nightly (03:17 UTC) and on dispatch, runs full, saves the baseline when the ref is `main`, and uploads `mutation.json`.
- [`measure-ch5.yml`](.github/workflows/measure-ch5.yml): dispatch only. Three jobs, one per runner. Each job runs `scripts/measure-ch5.mjs run`, which times four modes in order on the same machine and uploads `results/ch5-ci/runs/<run>/`.
- The change between baseline and incremental: `subject/src/query.ts`, `s.length < 2` becomes `s.length <= 1`. The behaviour is the same, so the suite stays green. 7 mutants change, so incremental tests 7 and reuses the rest. The script applies the edit and reverts it.
- The four modes per run: `full` (clean tree, builds the baseline), `incremental` (changed tree, warm baseline), `changed-files` (changed tree, `query.ts` only), `full-changed` (changed tree, full). `full-changed` checks that incremental gives the same detected/undetected verdict for every mutant as a full run.
- The baseline is a cache, not an artifact. A PR can restore a cache that `main` saved, and PRs never write it.

Limits: one library, one commit, one small change, 3 runners. With `--mutate`, the `break` threshold applies to the changed files' own score, not the project's. Incremental time depends on how much changes: a change to a widely used helper re-tests more mutants.

## Chapter 6: agents writing tests, with and without a survivor list

Write-up: [Agents in the loop: mutation-guided test writing](https://garyparker.dev/blog/agents-in-the-loop-mutation-guided-test-writing).

**The question:** if you give an agent the list of surviving mutants, does it write better tests than an agent told only to improve the suite?

**The answer:** yes, on test quality. Arm B (survivor list) detects 72 / 73 / 77 new mutants with 23 / 25 / 28 tests: 2.88 kills per test at the median. Arm A (no list) detects 51 / 65 / 72 with 58 / 59 / 66 tests: 1.07 kills per test. The human tests from chapter 4 detect 62 with 31 tests.

| | Arm A | Arm B | Human (chapter 4) |
|---|---|---|---|
| Runs (valid) | 5 (5) | 5 (5) | 1 |
| Newly detected mutants | 51 / 65 / 72 | 72 / 73 / 77 | 62 |
| Tests added | 58 / 59 / 66 | 23 / 25 / 28 | 31 |
| Kills per test | 0.88 / 1.07 / 1.22 | 2.67 / 2.88 / 3.26 | 2 |
| Tests with no kill at all | 30 / 34 / 38 | 2 / 5 / 5 | 0 |
| Mutation score (%) | 87.64 / 89.02 / 89.71 | 89.71 / 89.81 / 90.21 | 88.72 |
| Agent cost (USD) | 0.39 / 0.53 / 0.61 | 0.38 / 0.4 / 0.42 | - |

Cells are min / median / max over the runs.

- Arm A prompt: [`prompts/ch6-a.md`](prompts/ch6-a.md). Arm B is the same prompt plus the 129 Survived and NoCoverage mutants outside `src/punycode.ts` ([`prompts/ch6-b.md`](prompts/ch6-b.md)).
- Both arms run headless Claude Code (`claude-sonnet-5-5`, 2.1.334) in a fresh clone of the chapter 3 baseline. They write tests under `agent/` only, and a diff check rejects a run that changes anything else.
- Tests with no unique kill: 34 / 37 / 44 in arm A, 4 / 6 / 6 in arm B, 7 in the human set.
- Overlap with the 62 human kills: 35 / 42 / 46 in arm A, 45 / 49 / 51 in arm B. Mutants detected that the human tests missed: 16 / 22 / 26 in arm A, 21 / 26 / 28 in arm B.
- Total agent cost: USD 2.59 for arm A, USD 1.99 for arm B.
- Per run: [`results/ch6-agent/summary.md`](results/ch6-agent/summary.md). Each `results/ch6-agent/<arm>-<n>/` holds the prompt, transcript, Vitest and Stryker output and `summary.json`.

Limits: one library, one model, one prompt per arm, 5 runs per arm. The score and kill counts are for this suite at this commit.

## Chapter 7: a coverage gate and a mutation gate on agent pull requests

Write-up: [A mutation gate for AI-written pull requests](https://garyparker.dev/blog/mutation-gate-for-ai-written-pull-requests).

**The question:** an agent opens a pull request with tests. Does a coverage gate catch a weak test, and does a mutation gate on the changed lines do better?

**The answer:** the coverage gate blocked 0 of 33 PR states. The mutation gate blocked 24. Both gates use a threshold of 80.

| Arm | PR states | Coverage gate blocks | Mutation gate blocks |
|---|---|---|---|
| H: the upstream human PR | 3 | 0 | 1 |
| A: agent PR, 5 runs per task | 15 | 0 | 8 |
| W: weak PR (A with every assertion removed) | 15 | 0 | 15 |

- 3 tasks, each an upstream ufo PR reverted on the pinned commit: `filterQuery` (#287), `withProtocol` (#242) and `withoutBase` (#335). The agent gets the task text and implements it with tests ([`prompts/ch7.md`](prompts/ch7.md), [`tasks/ch7/`](tasks/ch7/)).
- The weak PR (W) is each agent PR with every `expect(...)` chain turned into a bare evaluation. The code under test still runs, so the tests assert nothing. All 15 pass coverage. All 15 fail the mutation gate.
- Coverage gate: at least 80% of the executable lines the PR added or changed in `subject/src` are covered (v8). Mutation gate: Stryker score of at least 80 on the changed line ranges.
- Mutation gate blocks per task, agent PRs: `filterQuery` 3 of 5, `withProtocol` 0 of 5, `withoutBase` 5 of 5. The human PR is blocked on `filterQuery` only. Every `withoutBase` agent PR scores 75%: one of 4 mutants survives.
- Gate time per PR state: coverage 0.8-2.1 s, mutation 2.8-4 s.
- The 15 agent runs cost USD 1.25 in total.
- Every state: [`results/ch7-gates/summary.md`](results/ch7-gates/summary.md). Each `results/ch7-gates/<task>-<arm>-<n>/` holds the PR patch, prompt, transcript, and gate output.

Limits: 3 tasks, one model, 5 runs per task. The mutation gate runs on the changed lines only, and a PR with no mutants passes (none occurred here).

## Chapter 8: rule-based mutants and LLM-written faults on one module

**The question:** Stryker's mutants come from fixed rules. An LLM can propose the faults a developer would write. On one module, which gaps in ufo's suite does each one show?

**The answer:** on `subject/src/query.ts` the LLM faults showed gaps that Stryker's mutants did not. They also missed 2 of the 3 gaps Stryker showed.

| | Arm R: Stryker rules | Arm L: LLM faults |
|---|---|---|
| Mutants per run | 78 | 29-30 proposed |
| Invalid, or duplicate within the run | - | 0 |
| Duplicate of a Stryker mutant | - | 0-3 |
| Run against ufo's suite | 78 | 27-29 |
| Survived the suite | 11 (9 survived, 2 no coverage) | 8-11 |
| Judged equivalent | 2 | 2-4 |
| Confirmed suite gaps | 9 | 6-8 |
| Confirmed gaps on a line where Stryker shows none | - | 4-6 mutants, on 3-4 lines |
| Cost per run | USD 0.04 (judge only) | USD 0.04-0.09 (propose and judge) |

- 5 runs per arm. Arm R is deterministic: all 5 runs give the same 78 mutants, the same statuses as chapter 3, and 85.9%. Arm L varies: the cells are the min and max over its 5 runs.
- Arm L: `claude-sonnet-5-5` gets the source of `query.ts`, not the tests, and proposes 30 realistic faults as exact find-and-replace edits ([`prompts/ch8-propose.md`](prompts/ch8-propose.md)). A fault is invalid if the edit does not apply once, does not parse, or changes nothing. Valid faults that Stryker already has are counted, not run. The rest run against ufo's own suite.
- Every mutant the suite misses, in both arms, goes to a judge call ([`prompts/ch8-judge.md`](prompts/ch8-judge.md)). The judge says "equivalent", or gives one expression that should return different values on the original and the mutant. The harness runs that expression on both. Different results = confirmed gap. A witness that does not separate them = unconfirmed (0 times). The judge gets one retry.
- Stryker's 9 confirmed gaps are 3 holes in the suite: the default argument of `parseQuery` (line 48), a query string without a leading `?` (line 53) and the `__proto__` and `constructor` guard (lines 62-64, 7 mutants).
- Across the 5 L runs: 10 distinct confirmed-gap mutants. 8 are on 4 lines where Stryker shows no gap: 57 (the key regex allows an empty key), 61 (the key is not decoded), 102 (a key-only item is not encoded) and 109 (array items: the key or the value is not encoded, or the wrong encoder is used). Lines 57 and 61 are in `parseQuery`, which has Stryker gaps elsewhere. `encodeQueryItem` has none, and every L run found at least one gap in it. Every L run also found the guard on lines 62-64. No L run found lines 48 or 53.
- All 8 distinct equivalent mutants in `results/ch8-llm/` (2 from Stryker, 6 from the LLM) were read by hand and are equivalent: `s.length < 2` against `< 3` or `< 1` (a match has 0 or 3 entries), `decodeQueryKey` against `decodeQueryValue` (identical bodies), `(.*)` against `(.+)?`, and a default of `"&"` for `""`.
- "On a line where Stryker shows none" means the changed lines do not overlap a mutant that the judge confirmed in at least 3 of 5 R runs. It is a line-level test, not a behaviour-level one.
- The 10 runs cost USD 0.51 (102 judge calls). Prompt caching changes the cost of later calls in a session. Times are not in this table. They come from the CI workflow [`measure-ch8.yml`](.github/workflows/measure-ch8.yml), run [50504678980](https://github.com/qa-gary-parker/poc-mutation-testing-ufo/actions/runs/50504678980) at `8cacc7b`, and are in `results/ch8-ci/`.
- CI times (Linux x64, 4 CPUs, 5 runners with 5 different CPU models): a full Stryker run of the 78 arm R mutants took 9-14 s (median 11). Re-running the 140 L mutants that were run against ufo's suite took 1.067-3.076 s each (median 1.103), with the unmutated suite at 1.392 s, and no status changed. The two figures time different things: one Stryker run for all mutants, with per-test coverage, against one whole-suite run per L mutant. They are not a speed comparison.
- Every run: `results/ch8-llm/<arm>-<n>/` holds `summary.json`, `mutants.json` (every mutant, its status and verdict, and each witness) and, for L, the raw reply `proposals.txt`. Totals: [`results/ch8-llm/summary.md`](results/ch8-llm/summary.md).

Limits: one module, one model, one prompt, 5 runs. The proposer does not see the tests. Type errors are not checked (Stryker's config here has no type checker either). Survivors are gaps in ufo's suite, not bugs in ufo.

## Run it again

```bash
npm ci
npm run test:subject   # ufo's own suite
npm run measure:ch3    # rewrites results/ch3-report/
npm run verify:snippets  # rewrites results/ch3-report/snippets.json
npm run measure:ch4    # rewrites results/ch4-kills/, except accepted.json
npm run measure:ch5 -- run <label>  # times the 3 modes on this machine; no label rebuilds results/ch5-ci/summary.*
npm run run:ch6 -- <A|B> <n>  # one agent run, then Stryker; writes results/ch6-agent/<arm>-<n>/ (needs the claude CLI)
npm run aggregate:ch6  # rewrites results/ch6-agent/summary.*
npm run task:ch7 -- check <task>  # proves the task's revert applies and the suite stays green
npm run run:ch7 -- <task> <H|A|W> <n>  # one PR state, then both gates; writes results/ch7-gates/<task>-<arm>-<n>/
npm run aggregate:ch7  # rewrites results/ch7-gates/summary.*
npm run run:ch8 -- <R|L> <n>  # one arm run; writes results/ch8-llm/<arm>-<n>/ (needs the claude CLI)
npm run aggregate:ch8  # rewrites results/ch8-llm/summary.*
npm run ci:ch8 -- recheck  # reruns every committed L mutant against ufo's suite and fails if a status changed
npm test               # checks results/ against the numbers above
```

## Files

- `subject/src`, `subject/test`, `subject/LICENSE`: ufo at [`f06c800`](https://github.com/unjs/ufo/tree/f06c800d0c59f2a4a1b9ba65eb6cb61a84419be6) (v1.6.4), copied unchanged. ufo is MIT licensed.
- [`vitest.subject.config.ts`](vitest.subject.config.ts): runs ufo's suite. [`stryker.config.mjs`](stryker.config.mjs) uses it, and mutates `subject/src` except `index.ts`, which only re-exports.
- [`scripts/measure-ch3.mjs`](scripts/measure-ch3.mjs): runs ufo's suite once, runs Stryker twice, fails if any mutant's status differs between the runs, and writes `results/ch3-report/`.
- [`scripts/verify-snippets.mjs`](scripts/verify-snippets.mjs): applies mutants #397, #595 and #258 to copies of `subject/src`, runs the two tests in [`snippets/gaps.test.ts`](snippets/gaps.test.ts) against ufo and each mutant, compares `toASCII` output for #258, and writes `results/ch3-report/snippets.json`.
- `results/ch3-report/`: `snippets.json` (the snippet outcomes, error text, and the #258 inputs), `summary.json` and `summary.md` (the numbers above), `mutation.json` and `mutation.html` (the raw report), `test.txt`, `stryker-1.txt`, `stryker-2.txt`, and `env.json` (tool versions, machine, run times).
- `results/ch3-report-under-load/`: a rerun on a busy machine (load average 32) that the measure script rejected. 9 static mutants timed out in the second run (8 had survived and 1 was killed in the first), and the second run scored 83.38%. `differ.json` lists them; `stryker-1.txt` and `stryker-2.txt` are the two logs.
- [`tests/ch3-report.test.ts`](tests/ch3-report.test.ts): checks the headline numbers in `summary.json`, recounts the statuses from `mutation.json`, and checks that `snippets.json` matches a fresh run of `verify-snippets`.
- `kills/`: the chapter 4 tests. [`vitest.ch4.config.ts`](vitest.ch4.config.ts) runs them with ufo's suite. [`stryker.ch4.config.mjs`](stryker.ch4.config.mjs) uses that config and sets `disableBail`, so the report lists every test that kills each mutant.
- [`scripts/measure-ch4.mjs`](scripts/measure-ch4.mjs): runs both suites once and Stryker twice, and writes `results/ch4-kills/`. It compares the report with chapter 3 by mutant id. It fails if:
  - the runs differ;
  - a mutant that chapter 3 detected is now missed;
  - an added test kills nothing new;
  - `accepted.json` is not exactly the undetected mutants outside `punycode.ts`.
  
  `--render` rebuilds `summary.json` and `summary.md` from the committed outputs without running anything. [`scripts/report-lib.mjs`](scripts/report-lib.mjs) holds the helpers it shares.
- `results/ch4-kills/`: `accepted.json` (written by hand: each accepted mutant's class and reason), and the same output files as chapter 3.
- [`tests/ch4-kills.test.ts`](tests/ch4-kills.test.ts): checks the chapter 4 numbers, and recounts the statuses and the accepted list from `mutation.json`.
- [`.github/workflows/measure.yml`](.github/workflows/measure.yml): checks `subject/` against ufo at the pinned commit, runs the measures and the tests, and fails if a committed `summary.json` changes or is missing. The chapter 4 job uploads `results/ch4-kills/` as an artifact.
- [`stryker.ch5.config.mjs`](stryker.ch5.config.mjs), [`.github/workflows/mutation.yml`](.github/workflows/mutation.yml), [`.github/workflows/measure-ch5.yml`](.github/workflows/measure-ch5.yml), [`scripts/measure-ch5.mjs`](scripts/measure-ch5.mjs): chapter 5, described above. Without arguments the script reads the downloaded `results/ch5-ci/runs/<run>/` folders and writes `summary.json` and `summary.md`.
- `results/ch5-ci/`: `runs/run-1` to `run-3` (the CI artifacts: `env.json`, and `run.json` plus `stryker.txt` per mode), `summary.json`, `summary.md`, and `gate-and-pr-runs.md`.
- `results/ch5-workflow/`: the logs of the `Mutation` workflow runs (`baseline.log` saves the cache on `main`, `pr-cold.log` and `pr-warm.log` are pull requests), and `runs.json` with their run IDs. `results/ch5-gate/`: the local run with `break` at 90 (`stryker.txt`, `exit-code.txt`, `env.json`).
- [`tests/ch5-ci.test.ts`](tests/ch5-ci.test.ts): checks the chapter 5 numbers in this README against `summary.json`, and recomputes `summary.json` from the `run.json` files.
- [`stryker.ch8.config.mjs`](stryker.ch8.config.mjs), [`scripts/ch8-run.mjs`](scripts/ch8-run.mjs), [`scripts/ch8-lib.mjs`](scripts/ch8-lib.mjs), [`scripts/ch8-witness.mjs`](scripts/ch8-witness.mjs), [`scripts/ch8-aggregate.mjs`](scripts/ch8-aggregate.mjs): chapter 8, described above.
- [`scripts/ch8-ci.mjs`](scripts/ch8-ci.mjs) and [`.github/workflows/measure-ch8.yml`](.github/workflows/measure-ch8.yml): the CI recheck and the timing runs. [`tests/ch8-results.test.ts`](tests/ch8-results.test.ts) checks the chapter 8 numbers in this README against `results/ch8-llm/`.

## Pinning

ufo's files are copied into `subject/` instead of fetched at run time. The run needs no network, and a later chapter can change a test as a plain diff. The workflow's first step fetches ufo at the pinned commit and diffs it against `subject/`, so the copy cannot drift.

## Method

- Tools: StrykerJS 10.1.1 with `@stryker-mutator/vitest-runner` 10.1.1, Vitest 4.1.5 (ufo asks for `^4.1.5` at this commit; this repo pins the exact version), Node v24.14.1, macOS (Darwin 24.6.0, arm64, Apple M4 Max), as recorded in `results/ch3-report/env.json`.
- Stryker uses its default mutators and `perTest` coverage analysis. Mutation score = (killed + timeout) / (killed + timeout + survived + no coverage). Score of covered code leaves out no-coverage mutants.
- 2 Stryker runs, 82.59% on both, with the same status for every mutant.
- Vitest runs 489 tests. The report lists 487: Stryker keys tests by full name, and two pairs of ufo's tests share a name.
- Chapter 4 uses the same tools on a GitHub-hosted runner (Linux x64, 2 CPUs), as recorded in `results/ch4-kills/env.json`. 2 Stryker runs, 88.72% on both, with the same status for every mutant.
- Chapters 6, 7 and 8 use the same tool versions, with Claude Code 2.1.334 in chapters 6 and 7 and 2.1.353 in chapter 8 (`claude-sonnet-5-5`), on the same Apple M4 Max (Darwin 24.6.0, arm64), as recorded in each run's `summary.json`. Chapter 7 also uses `@vitest/coverage-v8` 4.1.5.

This is a proof of concept. It is not maintained as a library.

<!-- links:start -->
## Links

- Write-up: [Killing Survivors Without Chasing the Score: 31 Tests, 62 Mutants](https://garyparker.dev/blog/killing-survivors-without-chasing-the-score)
- Video: [youtu.be/JXn-q_C47FM](https://youtu.be/JXn-q_C47FM)
- More experiments: [garyparker.dev/measured](https://garyparker.dev/measured)
- Newsletter: [garyparker.dev/newsletter](https://garyparker.dev/newsletter)
<!-- links:end -->
