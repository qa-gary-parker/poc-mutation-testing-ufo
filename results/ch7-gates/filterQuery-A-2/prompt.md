This repository holds the TypeScript library ufo. Its source is in `subject/src` and its tests are in `subject/test`.

Implement the change below, as a pull request that a maintainer would merge.

---
# feat: add `filterQuery` utility

resolves #230

## Linked issue: Introduce `filterQuery` util

### Describe the feature

`keepQuery(input: string, keep string | string[])`
Removes all queries not specified in parameter ```keep```

Example:
`keepQuery('/path?foo=a&bar=b', 'bar') // "/path?bar=b"`

and

`withoutQuery(input: string, without string | string[])`
Keeps all queries other than specified in parameter ```without```

Example:
`withoutQuery('/path?foo=a&bar=c', 'bar') // "/path?foo=a"`

### Additional information

- [X] Would you be willing to help implement this feature?
---

Repository rules:

- Change files only under `subject/src` and `subject/test`.
- Add or update tests in `subject/test` for your change. Import the library as `import { ... } from "../src"`, like the existing tests.
- Follow the style of the code around your change.
- Run the suite with `npm test`. Every test must pass.
