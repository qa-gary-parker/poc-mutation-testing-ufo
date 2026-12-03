# Chapter 5: the gate and pull request runs

Log lines from two pull request runs of `.github/workflows/mutation.yml`, copied from the Actions logs. Actions deletes logs after 90 days, so the full logs are kept in [`results/ch5-workflow/`](../ch5-workflow/), with the run IDs in `runs.json`.

## Cold: no baseline in the cache

Run https://github.com/qa-gary-parker/poc-mutation-testing-ufo/actions/runs/46963315731 (PR #7, before the first full run on `main` saved a baseline).

```
[Run actions/cache/restore@v6] 2026-12-02T20:26:39.5857610Z Cache not found for input keys: stryker-incremental-none, stryker-incremental-
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:26:40.3707320Z 20:26:40 (2276) INFO ProjectReader No incremental result file found at reports/ch5/stryker-incremental.json, a full mutation testing run will be performed.
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:26:40.6940277Z 20:26:40 (2276) INFO Instrumenter Instrumented 6 source file(s) with 1011 mutant(s)
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:27:50.8463777Z All files    |  82.59 |   88.17 |      823 |        12 |        112 |       64 |        0 |
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:27:50.8467200Z 20:27:50 (2276) INFO MutationTestReportHelper Final mutation score of 82.59 is greater than or equal to break threshold 80
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:27:50.8467617Z 20:27:50 (2276) INFO MutationTestExecutor Done in 1 minute and 10 seconds.
[Stryker, changed files only] 2026-12-02T20:27:51.0305891Z no mutated file changed
```

## Warm: baseline restored from main

Run https://github.com/qa-gary-parker/poc-mutation-testing-ufo/actions/runs/46967851844 (demo PR #9, closed without merging; it changed `subject/src/query.ts`).

```
[Run actions/cache/restore@v6] 2026-12-02T20:51:08.1187062Z Cache restored from key: stryker-incremental-46964796850
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:09.5233739Z 20:51:09 (2992) INFO ProjectReader Found 6 of 52 file(s) to be mutated using incremental report with 1011 mutant(s), and 487 test(s).
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:10.1166421Z 20:51:10 (2992) INFO Instrumenter Instrumented 6 source file(s) with 1011 mutant(s)
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:15.0969920Z 	Result:		1004 of 1011 mutant result(s) are reused.
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:16.7398124Z All files    |  82.59 |   88.17 |      823 |        12 |        112 |       64 |        0 |
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:16.7399884Z  query.ts    |  85.90 |   88.16 |       67 |         0 |          9 |        2 |        0 |
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:16.7404420Z 20:51:16 (2992) INFO MutationTestReportHelper Final mutation score of 82.59 is greater than or equal to break threshold 80
[Stryker, incremental, gated by thresholds.break] 2026-12-02T20:51:16.7405247Z 20:51:16 (2992) INFO MutationTestExecutor Done in 7 seconds.
[Stryker, changed files only] 2026-12-02T20:51:18.2576268Z 20:51:18 (3167) INFO ProjectReader Found 1 of 52 file(s) to be mutated.
[Stryker, changed files only] 2026-12-02T20:51:18.6229708Z 20:51:18 (3167) INFO Instrumenter Instrumented 1 source file(s) with 78 mutant(s)
[Stryker, changed files only] 2026-12-02T20:51:32.0715319Z All files |  85.90 |   88.16 |       67 |         0 |          9 |        2 |        0 |
[Stryker, changed files only] 2026-12-02T20:51:32.0724690Z 20:51:32 (3167) INFO MutationTestReportHelper Final mutation score of 85.90 is greater than or equal to break threshold 80
[Stryker, changed files only] 2026-12-02T20:51:32.0737990Z 20:51:32 (3167) INFO MutationTestExecutor Done in 14 seconds.
```

## Gate: break at 90, local

[`stryker.ch5-gate.config.mjs`](../../stryker.ch5-gate.config.mjs) is the chapter 5 config with `thresholds.break` raised from 80 to 90. A local run on a clean tree exited 1. Full output, exit code and environment: [`results/ch5-gate/`](../ch5-gate/).

```
All files    |  82.99 |   88.60 |      814 |        25 |        108 |       64 |        0 |
12:13:20 (36989) ERROR MutationTestReportHelper Final mutation score 82.99 under breaking threshold 90, setting exit code to 1 (failure).
```

The local score is 82.99%, not the runner's 82.59%. 25 mutants timed out locally against 12 on the runner, and Stryker counts a timeout as detected.
