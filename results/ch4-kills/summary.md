# Chapter 4: killing survivors without chasing the score

StrykerJS on [unjs/ufo](https://github.com/unjs/ufo) at `f06c800` (v1.6.4). Before: ufo's own suite (chapter 3 report). After: the same suite plus 31 tests in kills/, 520 tests in total. Stryker ran 2 times with every covering test (disableBail); every mutant had the same status in both runs.

| | Mutants | Killed | Timeout | Survived | No coverage | Mutation score | Score of covered code |
|---|---|---|---|---|---|---|---|
| Before | 1011 | 823 | 12 | 112 | 64 | 82.59% | 88.17% |
| After | 1011 | 881 | 16 | 59 | 55 | 88.72% | 93.83% |

62 mutants that ufo's suite missed are now detected: 2 per added test on average. 67 undetected mutants are accepted with a reason; 47 more are in src/punycode.ts, out of scope.

4 mutants went from Killed to Timeout (#323, #325, #359, #369): with disableBail, Stryker runs every covering test instead of stopping at the first failure, and the run hit the timeout. Both statuses count as detected.

## Mutants killed per added test

Only mutants that ufo's suite missed. "Only this test" counts mutants no other test kills.

| Test | File | Kills | Only this test |
|---|---|---|---|
| parseURL edge cases only treats a script protocol at the start as special | kills/parse-edge-cases.test.ts | 2 (#46, #49) | 2 |
| parseURL edge cases parses and stringifies a protocol-relative URL | kills/parse-edge-cases.test.ts | 2 (#112, #174) | 2 |
| parseURL edge cases uses defaultProto for input without a protocol | kills/parse-edge-cases.test.ts | 1 (#68) | 1 |
| encodeQueryValue edge cases keeps backticks unencoded | kills/query-edge-cases.test.ts | 1 (#16) | 1 |
| parseQuery edge cases ignores __proto__ and constructor keys | kills/query-edge-cases.test.ts | 8 (#375, #397, #398, #399, #401, #402, #404, #405) | 7 |
| parseQuery edge cases parses a string without a leading ? | kills/query-edge-cases.test.ts | 1 (#375) | 0 |
| base edge cases withBase keeps input that already starts with the base and a query | kills/utilities-edge-cases.test.ts | 2 (#735, #737) | 2 |
| base edge cases withoutBase keeps slashes in the query | kills/utilities-edge-cases.test.ts | 1 (#761) | 1 |
| base edge cases withoutBase with an empty base returns the input | kills/utilities-edge-cases.test.ts | 5 (#741, #742, #776, #778, #779) | 2 |
| hasProtocol edge cases acceptRelative: a double slash later in the path is not protocol-relative | kills/utilities-edge-cases.test.ts | 1 (#559) | 1 |
| hasProtocol edge cases strict: a URL later in the input is not a protocol | kills/utilities-edge-cases.test.ts | 2 (#544, #547) | 2 |
| isEmptyURL "" | kills/utilities-edge-cases.test.ts | 3 (#776, #778, #779) | 0 |
| isEmptyURL "/" | kills/utilities-edge-cases.test.ts | 5 (#776, #778, #779, #781, #783) | 2 |
| isEmptyURL "/a" | kills/utilities-edge-cases.test.ts | 1 (#776) | 0 |
| isScriptProtocol edge cases https: | kills/utilities-edge-cases.test.ts | 2 (#595, #597) | 0 |
| isScriptProtocol edge cases javascript:alert(1) | kills/utilities-edge-cases.test.ts | 3 (#566, #595, #597) | 1 |
| isScriptProtocol edge cases xjavascript: | kills/utilities-edge-cases.test.ts | 4 (#565, #569, #595, #597) | 2 |
| join edge cases joinRelativeURL resolves .. after a host | kills/utilities-edge-cases.test.ts | 1 (#835) | 1 |
| join edge cases joinRelativeURL resolves .. against the previous segment | kills/utilities-edge-cases.test.ts | 1 (#848) | 1 |
| join edge cases joinURL keeps slashes inside a segment | kills/utilities-edge-cases.test.ts | 1 (#571) | 1 |
| leading slash edge cases withoutLeadingSlash of / is / | kills/utilities-edge-cases.test.ts | 1 (#706) | 1 |
| resolveURL edge cases adds a query-only segment without touching the path | kills/utilities-edge-cases.test.ts | 2 (#937, #969) | 0 |
| resolveURL edge cases ignores a / segment | kills/utilities-edge-cases.test.ts | 1 (#930) | 1 |
| resolveURL edge cases ignores an empty ? segment | kills/utilities-edge-cases.test.ts | 5 (#937, #948, #950, #951, #953) | 4 |
| resolveURL edge cases keeps the segment's query as written when the base has none | kills/utilities-edge-cases.test.ts | 6 (#937, #955, #957, #958, #960, #969) | 4 |
| resolveURL edge cases overrides the hash, but not with an empty # | kills/utilities-edge-cases.test.ts | 6 (#937, #942, #944, #945, #946, #947) | 5 |
| trailing slash edge cases a second ? inside the query is kept | kills/utilities-edge-cases.test.ts | 3 (#570, #654, #694) | 2 |
| trailing slash edge cases hasTrailingSlash: a slash inside the path is not trailing | kills/utilities-edge-cases.test.ts | 1 (#570) | 0 |
| trailing slash edge cases withoutTrailingSlash keeps the query | kills/utilities-edge-cases.test.ts | 2 (#622, #624) | 2 |
| trailing slash edge cases withTrailingSlash keeps the query | kills/utilities-edge-cases.test.ts | 1 (#570) | 0 |
| withFragment edge cases an empty # leaves the fragment unchanged | kills/utilities-edge-cases.test.ts | 5 (#992, #993, #995, #997, #998) | 5 |

## Accepted undetected mutants

### equivalent: The capture group always matches, so the default value is never used.

- #54 src/parse.ts:56:34, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #88 src/parse.ts:78:17, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #115 src/parse.ts:113:21, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`

### equivalent: The fallback array is only read from index 1, and the mutant only changes index 0.

- #87 src/parse.ts:75:62, ArrayDeclaration, NoCoverage: `[]` -> `["Stryker was here"]`
- #97 src/parse.ts:78:73, ArrayDeclaration, NoCoverage: `[]` -> `["Stryker was here"]`
- #128 src/parse.ts:114:48, ArrayDeclaration, NoCoverage: `[]` -> `["Stryker was here"]`
- #145 src/parse.ts:158:64, ArrayDeclaration, NoCoverage: `[]` -> `["Stryker was here"]`
- #390 src/query.ts:57:51, ArrayDeclaration, Survived: `[]` -> `["Stryker was here"]`

### equivalent: A match of this regex always has 3 entries, so < 2 and <= 2 give the same answer.

- #393 src/query.ts:58:9, EqualityOperator, Survived: `s.length < 2` -> `s.length <= 2`

### equivalent: Without the ?, the group matches "" instead of undefined, and the default path = "" gives the same result.

- #95 src/parse.ts:78:52, Regex, Survived: `/([^#/?]*)(.*)?/` -> `/([^#/?]*)(.*)/`

### equivalent: test() matches a prefix, so one slash after the colon matches the same inputs as one or two.

- #549 src/utils.ts:11:31, Regex, Survived: `/^[\s\w\0+.-]{2,}:([/\\]{1,2})/` -> `/^[\s\w\0+.-]{2,}:([/\\])/`

### equivalent: This branch only runs when the input ends in a slash, so the input is never empty and the "/" fallback is never used.

- #672 src/utils.ts:199:21, StringLiteral, NoCoverage: `"/"` -> `""`

### equivalent: Empty inputs are already filtered out, and a "/" input splits into empty segments that the inner loop skips.

- #811 src/utils.ts:467:9, ConditionalExpression, Survived: `!i || i === "/"` -> `false`
- #812 src/utils.ts:467:9, LogicalOperator, Survived: `!i || i === "/"` -> `!i && i === "/"`
- #814 src/utils.ts:467:15, ConditionalExpression, Survived: `i === "/"` -> `false`
- #816 src/utils.ts:467:21, StringLiteral, Survived: `"/"` -> `""`
- #817 src/utils.ts:467:26, BlockStatement, Survived: `{ continue; }` -> `{}`

### equivalent: The guard above already returns for an empty hash, so hash === "" is never true.

- #1000 src/utils.ts:741:17, ConditionalExpression, Survived: `hash === ""` -> `false`
- #1002 src/utils.ts:741:26, StringLiteral, Survived: `""` -> `"Stryker was here!"`
- #1003 src/utils.ts:741:31, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`

### low value: Default for an omitted argument. A test would call the function with no input.

- #41 src/encoding.ts:174:35, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #44 src/parse.ts:51:34, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #113 src/parse.ts:112:35, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #130 src/parse.ts:133:35, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #134 src/parse.ts:157:35, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #190 src/parse.ts:221:11, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #373 src/query.ts:48:22, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #600 src/utils.ts:128:11, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #696 src/utils.ts:220:41, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #700 src/utils.ts:235:45, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #707 src/utils.ts:250:42, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`

### low value: The Symbol.for key is only visible to a second copy of ufo reading the same parsed object.

- #43 src/parse.ts:4:37, StringLiteral, Survived: `"ufo:protocolRelative"` -> `""`

### low value: Only reached by a URL with no // after the scheme, such as mailto:a@b.com, which parseURL turns into all-empty fields. A test would pin that output.

- #70 src/parse.ts:72:47, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #75 src/parse.ts:75:14, Regex, Survived: `/^[\s\0]*([\w+.-]{2,}:)?\/\/([^/@]+@)?(.*)/` -> `/[\s\0]*([\w+.-]{2,}:)?\/\/([^/@]+@)?(.*)/`

### low value: Only differs when a full URL sits in the middle of a path and ".." follows it.

- #843 src/utils.ts:483:11, ConditionalExpression, Survived: `sindex === 1` -> `true`

### low value: Only differs when a doubled slash leaves "./" at the start or end of the joined path: ".//b" comes back as "././/b". A test would pin what joinRelativeURL does with a doubled slash.

- #879 src/utils.ts:498:47, MethodExpression, Survived: `url.startsWith("./")` -> `url.endsWith("./")`

### low value: Fast path for input with nothing to do. The slow path parses and rebuilds the input: "HTTP://a.com/x" comes back as "http://a.com/x", and "mailto:a@b.com" comes back as "//". A test would pin what the function returns for input it was not called to change.

- #770 src/utils.ts:370:7, ConditionalExpression, Survived: `!input.includes("?")` -> `false`
- #771 src/utils.ts:370:23, StringLiteral, Survived: `"?"` -> `""`
- #772 src/utils.ts:370:29, BlockStatement, Survived: `{ return input; }` -> `{}`
- #933 src/utils.ts:627:7, ConditionalExpression, Survived: `filteredInputs.length === 0` -> `false`
- #935 src/utils.ts:627:36, BlockStatement, Survived: `{ return base; }` -> `{}`

### low value: Only reached when both queries are non-empty but hold no parameters, such as "?&".

- #963 src/utils.ts:655:22, ConditionalExpression, Survived: `queryString.length > 0` -> `true`
- #965 src/utils.ts:655:22, EqualityOperator, Survived: `queryString.length > 0` -> `queryString.length >= 0`
- #968 src/utils.ts:655:67, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`

### low value: Only differs when the first key of the merged query starts with "?", such as a base query of "??a=1": the mutant drops one "?". A test would pin a doubled question mark.

- #967 src/utils.ts:655:47, StringLiteral, Survived: `"?"` -> `""`

### deprecated: $URL and createURL in url.ts are marked @deprecated upstream in favour of the native URL or parseURL.

- #451 src/url.ts:23:23, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #465 src/url.ts:45:41, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #471 src/url.ts:53:45, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #477 src/url.ts:61:32, ConditionalExpression, NoCoverage: `this.pathname[0] === "/"` -> `false`
- #478 src/url.ts:61:32, EqualityOperator, NoCoverage: `this.pathname[0] === "/"` -> `this.pathname[0] !== "/"`
- #479 src/url.ts:61:53, StringLiteral, NoCoverage: `"/"` -> `""`
- #481 src/url.ts:66:12, ConditionalExpression, Survived: `q.length > 0` -> `true`
- #483 src/url.ts:66:12, EqualityOperator, Survived: `q.length > 0` -> `q.length >= 0`
- #486 src/url.ts:66:37, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #496 src/url.ts:80:11, ConditionalExpression, Survived: `typeof value === "string"` -> `true`
- #503 src/url.ts:88:52, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #510 src/url.ts:96:9, ConditionalExpression, Survived: `!this.auth` -> `false`
- #511 src/url.ts:96:21, BlockStatement, NoCoverage: `{ return ""; }` -> `{}`
- #512 src/url.ts:97:14, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #515 src/url.ts:102:56, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #520 src/url.ts:109:47, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #522 src/url.ts:110:28, StringLiteral, NoCoverage: `""` -> `"Stryker was here!"`
- #523 src/url.ts:112:12, ConditionalExpression, Survived: `this.hasProtocol && this.isAbsolute` -> `true`
- #525 src/url.ts:112:12, LogicalOperator, Survived: `this.hasProtocol && this.isAbsolute` -> `this.hasProtocol || this.isAbsolute`
- #534 src/url.ts:124:9, ConditionalExpression, Survived: `url.pathname` -> `true`
- #538 src/url.ts:129:9, ConditionalExpression, Survived: `url.hash` -> `true`
- #543 src/url.ts:146:48, BlockStatement, NoCoverage: `{ return new $URL(input); }` -> `{}`

## Out of scope: src/punycode.ts

47 undetected. A minified copy of punycode 2.1.1, vendored into ufo. Its gaps belong to punycode's tests, not ufo's.
