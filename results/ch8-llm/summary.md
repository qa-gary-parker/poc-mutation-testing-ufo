# Chapter 8: LLM-written mutants

Model claude-sonnet-5-5, Claude Code 2.1.353 (Claude Code), StrykerJS 10.1.1, Vitest 4.1.5, Node v24.14.1, ufo at `subject/src/query.ts` pinned `f06c800`. Cells are min-max (median) over 5 runs of arm R and 5 of arm L.


| | Arm R: Stryker rules | Arm L: LLM faults |
|---|---|---|
| Mutants | 78 | 29-30 (median 30) proposed |
| Invalid | - | 0 |
| Duplicate within the run | - | 0 |
| Duplicate of a Stryker mutant | - | 0-3 (median 2) |
| Run against the suite | 78 | 27-29 (median 28) |
| Survived the suite | 11 | 8-11 (median 9) |
| Judged equivalent | 2 | 2-4 (median 2) |
| Confirmed suite gaps (witness) | 9 | 6-8 (median 7) |
| Witness did not separate them | 0 | 0 |
| Confirmed gaps where Stryker shows no gap on that line | - | 4-6 (median 5) mutants on 3-4 (median 3) lines |
| Confirmed gaps in a function where Stryker shows no gap | - | 2-3 (median 3) mutants |
| Cost (USD) | 0.0357-0.0382 (median 0.0369) judge only | 0.0203-0.0222 (median 0.0208) propose + 0.0225-0.0691 (median 0.0407) judge |

Stryker's confirmed gaps are on lines 48, 53, 62-64. Across the 5 L runs: 10 distinct confirmed-gap mutants, new gap lines 57-57, 61-61, 102-102, 109-109; Stryker gap lines hit: 62-64; missed: 48, 53.
