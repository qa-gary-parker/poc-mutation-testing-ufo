# Chapter 6: agents in the loop

Model claude-sonnet-5-5, Claude Code 2.1.334 (Claude Code), StrykerJS 10.1.1, Vitest 4.1.5, Node v24.14.1, ufo at `f06c800`. Cells are min / median / max over the valid runs with at least one test.


| | Arm A | Arm B | Human (chapter 4) |
|---|---|---|---|
| Runs (valid) | 5 (5) | 5 (5) | 1 |
| Newly detected mutants | 51 / 65 / 72 | 72 / 73 / 77 | 62 |
| Tests added | 58 / 59 / 66 | 23 / 25 / 28 | 31 |
| Kills per test | 0.88 / 1.07 / 1.22 | 2.67 / 2.88 / 3.26 | 2 |
| Tests with no unique kill | 34 / 37 / 44 | 4 / 6 / 6 | 7 |
| Tests with no kill at all | 30 / 34 / 38 | 2 / 5 / 5 | 0 |
| Overlap with the 62 human kills | 35 / 42 / 46 | 45 / 49 / 51 | - |
| Detected, not in the human 62 | 16 / 22 / 26 | 21 / 26 / 28 | - |
| Mutation score (%) | 87.64 / 89.02 / 89.71 | 89.71 / 89.81 / 90.21 | 88.72 |
| Agent wall time (s) | 128 / 159 / 178 | 102 / 111 / 124 | - |
| Stryker time (s) | 56 / 84 / 92 | 54 / 64 / 81 | - |
| Agent cost (USD) | 0.39 / 0.53 / 0.61 | 0.38 / 0.4 / 0.42 | - |
| Agent turns | 17 / 19 / 22 | 16 / 18 / 20 | - |
| Denied tool calls per run | 5, 4, 4, 3, 3 | 3, 6, 4, 2, 4 | - |
| Total agent cost (USD) | 2.59 | 1.99 | - |

