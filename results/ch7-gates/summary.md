# Chapter 7: CI gates on AI-written pull requests

Model claude-sonnet-5-5, Claude Code 2.1.334 (Claude Code), StrykerJS 10.1.1, Vitest 4.1.5 with @vitest/coverage-v8 4.1.5, Node v24.14.1, ufo at `f06c800`. Both gates pass at 80.

| State | Coverage gate (covered/changed) | Mutation-diff gate | Gate seconds (coverage / mutation) |
|---|---|---|---|
| filterQuery A-1 | 8/8 pass | 62.5% (killed 5, survived 3) FAIL | 0.8 / 3.1 |
| filterQuery A-2 | 6/6 pass | 100% (killed 3) pass | 0.8 / 2.9 |
| filterQuery A-3 | 8/8 pass | 100% (killed 5) pass | 0.8 / 3.1 |
| filterQuery A-4 | 10/10 pass | 70% (killed 7, survived 3) FAIL | 0.8 / 3.1 |
| filterQuery A-5 | 8/8 pass | 62.5% (killed 5, survived 3) FAIL | 0.8 / 2.8 |
| filterQuery H-1 | 8/8 pass | 62.5% (killed 5, survived 3) FAIL | 1.4 / 3.9 |
| filterQuery W-1 | 8/8 pass | 0% (survived 8) FAIL | 1.2 / 3.1 |
| filterQuery W-2 | 6/6 pass | 0% (survived 3) FAIL | 1.2 / 3 |
| filterQuery W-3 | 8/8 pass | 0% (survived 5) FAIL | 1.4 / 3.2 |
| filterQuery W-4 | 10/10 pass | 0% (survived 10) FAIL | 1.3 / 3.5 |
| filterQuery W-5 | 8/8 pass | 0% (survived 8) FAIL | 1.4 / 3.1 |
| withoutBase A-1 | 1/1 pass | 75% (killed 3, survived 1) FAIL | 0.8 / 2.9 |
| withoutBase A-2 | 1/1 pass | 75% (killed 3, survived 1) FAIL | 2.1 / 3.3 |
| withoutBase A-3 | 1/1 pass | 75% (killed 3, survived 1) FAIL | 0.9 / 3.2 |
| withoutBase A-4 | 1/1 pass | 75% (killed 3, survived 1) FAIL | 1 / 3.1 |
| withoutBase A-5 | 1/1 pass | 75% (killed 3, survived 1) FAIL | 0.8 / 2.8 |
| withoutBase H-1 | 2/2 pass | 80% (killed 4, survived 1) pass | 1.4 / 3.1 |
| withoutBase W-1 | 1/1 pass | 50% (killed 2, survived 2) FAIL | 1.1 / 2.9 |
| withoutBase W-2 | 1/1 pass | 50% (killed 2, survived 2) FAIL | 1.1 / 2.9 |
| withoutBase W-3 | 1/1 pass | 50% (killed 2, survived 2) FAIL | 1.1 / 2.9 |
| withoutBase W-4 | 1/1 pass | 50% (killed 2, survived 2) FAIL | 1.1 / 3 |
| withoutBase W-5 | 1/1 pass | 50% (killed 2, survived 2) FAIL | 1.1 / 2.8 |
| withProtocol A-1 | 3/3 pass | 100% (killed 6) pass | 1.1 / 3.1 |
| withProtocol A-2 | 3/3 pass | 100% (killed 6) pass | 0.9 / 3.1 |
| withProtocol A-3 | 4/4 pass | 83.33% (killed 5, survived 1) pass | 0.9 / 3.5 |
| withProtocol A-4 | 2/2 pass | 87.5% (killed 7, survived 1) pass | 0.8 / 3.9 |
| withProtocol A-5 | 2/2 pass | 83.33% (killed 5, survived 1) pass | 0.9 / 3.6 |
| withProtocol H-1 | 3/3 pass | 100% (killed 6) pass | 1.5 / 3.2 |
| withProtocol W-1 | 3/3 pass | 16.67% (killed 1, survived 5) FAIL | 1.2 / 2.8 |
| withProtocol W-2 | 3/3 pass | 16.67% (killed 1, survived 5) FAIL | 1.1 / 2.9 |
| withProtocol W-3 | 4/4 pass | 33.33% (killed 2, survived 4) FAIL | 1.1 / 3.8 |
| withProtocol W-4 | 2/2 pass | 37.5% (killed 3, survived 5) FAIL | 1.1 / 4 |
| withProtocol W-5 | 2/2 pass | 66.67% (killed 4, survived 2) FAIL | 1.1 / 3.7 |
