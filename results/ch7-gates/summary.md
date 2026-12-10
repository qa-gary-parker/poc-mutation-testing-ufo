# Chapter 7: CI gates on AI-written pull requests

Model claude-sonnet-5-5, Claude Code 2.1.334 (Claude Code), StrykerJS 10.1.1, Vitest 4.1.5 with @vitest/coverage-v8 4.1.5, Node v24.14.1, ufo at `f06c800`. Both gates pass at 80.

| State | Coverage gate (covered/changed) | Mutation-diff gate | Gate seconds (coverage / mutation) |
|---|---|---|---|
| filterQuery A-1 | 8/8 pass | 62.5% (killed 5, survived 3) FAIL | 0.8 / 3.1 |
| filterQuery H-1 | 8/8 pass | 62.5% (killed 5, survived 3) FAIL | 1.4 / 3.9 |
| filterQuery W-1 | 8/8 pass | 0% (survived 8) FAIL | 2.1 / 3.6 |
