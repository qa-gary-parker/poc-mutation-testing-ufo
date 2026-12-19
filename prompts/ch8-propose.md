You are injecting faults into a TypeScript library to find gaps in its test suite. Below is `query.ts` from the URL library ufo. You cannot see its tests.

Propose {{COUNT}} distinct, realistic faults: bugs a developer could plausibly write, or introduce in a refactor, that change what `parseQuery`, `encodeQueryItem` or `stringifyQuery` return or throw. Think about wrong or missing conditions, edge-case inputs (empty strings, repeated keys, null, undefined, boolean and number values, arrays, keys with special characters), dropped steps, wrong defaults, removed safety checks and changed ordering.

Rules:
- Each fault is one exact-text replacement in the file. `find` is a substring that appears exactly once in the file, with enough context to be unique. `replace` is what it becomes.
- The mutated file must still be valid TypeScript.
- Do not change only comments, types, imports or whitespace.
- The faults must differ from each other in behaviour.
- Reply with only a JSON array and no other text: [{"description": "...", "find": "...", "replace": "..."}]

```ts
{{SOURCE}}
```
