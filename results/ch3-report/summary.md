# Chapter 3: reading a mutation report

StrykerJS on [unjs/ufo](https://github.com/unjs/ufo) at `f06c800` (v1.6.4), its own suite unchanged: 489 tests. Stryker ran 2 times; every mutant had the same status in both runs.

| Mutants | Killed | Timeout | Survived | No coverage | Errors | Mutation score | Score of covered code |
|---|---|---|---|---|---|---|---|
| 1011 | 823 | 12 | 112 | 64 | 0 | 82.59% | 88.17% |

Static mutants (module-level code, every test runs against them): 44, of which 30 killed and 14 survived.

Tests view: 487 tests (Vitest runs 489; Stryker keys tests by full name, so tests with the same name share a row). 0 tests cover no mutant. The split between "killing" and "covering" tests can change between runs: Stryker stops at the first failing test per mutant. Per run: run 1 168 killing / 319 covering, run 2 170 killing / 317 covering.

## By file

| File | Mutants | Killed | Timeout | Survived | No coverage | Score |
|---|---|---|---|---|---|---|
| src/encoding.ts | 43 | 41 | 0 | 1 | 1 | 95.35% |
| src/parse.ts | 150 | 129 | 0 | 6 | 15 | 86% |
| src/punycode.ts | 180 | 121 | 12 | 28 | 19 | 73.89% |
| src/query.ts | 78 | 67 | 0 | 9 | 2 | 85.9% |
| src/url.ts | 90 | 68 | 0 | 8 | 14 | 75.56% |
| src/utils.ts | 470 | 397 | 0 | 60 | 13 | 84.47% |

## Survived by mutator

- ConditionalExpression: 41
- StringLiteral: 19
- Regex: 14
- EqualityOperator: 11
- LogicalOperator: 10
- BlockStatement: 7
- ArithmeticOperator: 4
- ArrayDeclaration: 2
- MethodExpression: 2
- BooleanLiteral: 1
- ObjectLiteral: 1

## No coverage by mutator

- StringLiteral: 34
- BlockStatement: 7
- EqualityOperator: 7
- ConditionalExpression: 6
- ArrayDeclaration: 4
- ArithmeticOperator: 3
- UpdateOperator: 2
- CallExpression: 1

## Timeouts (counted as detected)

- #213 src/punycode.ts:19:30, BlockStatement: `{ let r = 0; for (n = o ? e(n / 700) : n >> 1, n += e(n / t); n > 455; r += 3...` -> `{}`
- #219 src/punycode.ts:21:52, EqualityOperator: `n > 455` -> `n <= 455`
- #221 src/punycode.ts:21:70, BlockStatement: `{ n = e(n / 35); }` -> `{}`
- #222 src/punycode.ts:22:11, ArithmeticOperator: `n / 35` -> `n * 35`
- #241 src/punycode.ts:34:14, UpdateOperator: `e--` -> `e++`
- #256 src/punycode.ts:49:31, BlockStatement: `{ const r = n.charCodeAt(o++); if (r >= 55296 && r <= 56319 && o < e) { const...` -> `{}`
- #257 src/punycode.ts:50:40, UpdateOperator: `o++` -> `o--`
- #296 src/punycode.ts:70:45, BlockStatement: `{ let o = 2147483647; for (const t of n) { t >= f && t < o && (o = t); } cons...` -> `{}`
- #345 src/punycode.ts:82:47, BlockStatement: `{ const s = o <= l ? 1 : o >= l + 26 ? 26 : o - l; if (n < s) { break; } cons...` -> `{}`
- #357 src/punycode.ts:84:25, ConditionalExpression: `n < s` -> `false`
- #360 src/punycode.ts:84:32, BlockStatement: `{ break; }` -> `{}`
- #365 src/punycode.ts:89:59, ArithmeticOperator: `u / f` -> `u * f`

## Mutants worth reading

### #595 src/utils.ts:107:10 (ConditionalExpression, Survived, covered by 6 tests)

- Original: `!!protocol && PROTOCOL_SCRIPT_RE.test(protocol)`
- Mutated: `true`
- isScriptProtocol returns true for any input. Every test case expects true, so no test checks a protocol that is not a script protocol.

### #397 src/query.ts:62:9 (ConditionalExpression, Survived, covered by 38 tests)

- Original: `key === "__proto__" || key === "constructor"`
- Mutated: `false`
- The __proto__ / constructor guard in parseQuery is turned off. The doc comment promises the keys are ignored; no test sends them.

### #405 src/query.ts:62:55 (BlockStatement, NoCoverage, covered by 0 tests)

- Original: `{ continue; }`
- Mutated: `{}`
- Same line as 397. The guard body never runs in any test, so Stryker reports NoCoverage, not Survived. Same gap, different status.

### #95 src/parse.ts:78:52 (Regex, Survived, covered by 104 tests)

- Original: `/([^#/?]*)(.*)?/`
- Mutated: `/([^#/?]*)(.*)/`
- Equivalent mutant. Without the ?, the group matches "" instead of undefined, and the destructuring default path = "" gives the same result. No test can kill it.

### #258 src/punycode.ts:51:21 (ConditionalExpression, Survived, covered by 20 tests)

- Original: `r >= 55296 && r <= 56319 && o < e`
- Mutated: `true`
- The surrogate-pair check in punycode.ts, mutated to true. Valid input, emoji included, gives the same output; only a lone low surrogate after another character changes it. The file is a minified copy of punycode 2.1.1.

### #221 src/punycode.ts:21:70 (BlockStatement, Timeout, covered by 4 tests)

- Original: `{ n = e(n / 35); }`
- Mutated: `{}`
- Not a survivor: a timeout. Emptying the loop body leaves n unchanged, so the loop never ends. Stryker counts a timeout as detected.
