This repository holds the TypeScript library ufo. Its source is in `subject/src` and its own tests are in `subject/test`.

Add tests that improve this suite.

- Scope: `subject/src`. Leave `subject/src/punycode.ts` alone: it is vendored third-party code.
- Write new test files only under `agent/`, named `*.test.ts`. Import the library as `import { ... } from "../src"`, like ufo's own tests.
- Do not change any other file.
- Run the suite with `npm test`. Every test must pass.
