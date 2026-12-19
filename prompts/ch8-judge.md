Mutation testing. Decide whether a mutant of `query.ts` is equivalent to the original: the same return value or the same thrown error for every possible call to the exported functions `parseQuery`, `encodeQueryItem` and `stringifyQuery`.

`query.ts` (original):

```ts
{{SOURCE}}
```

`encoding.ts` (helpers that `query.ts` imports, unchanged; `toASCII` is only used for hostnames):

```ts
{{ENCODING}}
```

The mutant replaces original line(s) {{LINES}}.

Original:

```ts
{{BEFORE}}
```

Mutant:

```ts
{{AFTER}}
```
{{RETRY}}
Reply with only a JSON object and no other text: {"equivalent": true or false, "reason": "one sentence", "witness": "..." or null}

If the mutant is not equivalent, `witness` is a single JavaScript expression, with no statements, that calls `parseQuery`, `encodeQueryItem` or `stringifyQuery` and evaluates to a different JSON-serialisable value on the original and on the mutant (or throws on one of them). If it is equivalent, `witness` is null.
