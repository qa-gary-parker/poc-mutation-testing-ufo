# Chapter 5: mutation testing in CI

StrykerJS 10.1.1, Vitest 4.1.5, Node v24.14.1 on [unjs/ufo](https://github.com/unjs/ufo) at `f06c800`. 3 runs per mode, one per GitHub-hosted runner. Each run does the four modes in order on the same machine.

The change: `subject/src/query.ts`, `s.length < 2` becomes `s.length <= 1`. Same behaviour, so the suite stays green.

| Mode | Wall time | Mutants tested | Mutants reused | Score |
|---|---|---|---|---|
| full | 70.5-107.4 s (median 84.1 s) | 1011 | 0 | 82.59% |
| incremental | 4.5-6.8 s (median 5.2 s) | 7 | 1004 | 82.59% |
| changed-files | 8.7-13 s (median 10.3 s) | 78 | 0 | 85.9% |
| full-changed | 69.2-109 s (median 83.1 s) | 1011 | 0 | 82.59% |

Full time divided by incremental time on the same runner: 15.67-16.17x. Full divided by changed-files: 8.1-8.26x.

Incremental and full-changed disagree on 0, 0, 0 mutants (one entry per run).
