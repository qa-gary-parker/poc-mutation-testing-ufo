This repository holds the TypeScript library ufo. Its source is in `subject/src` and its tests are in `subject/test`.

Implement the change below, as a pull request that a maintainer would merge.

---
# fix(withoutBase): collapse leading slashes

slicing the base prefix from inputs like `/legacy//evil.com` left the
remainder as `//evil.com`, which browsers interpret as a protocol-relative
URL. This enabled an open redirect when consumers (e.g. nitro route rules)
fed the result into a redirect Location header.

Normalize all leading slashes on the trimmed remainder so the output is
always a single-host-relative path.

## Summary by CodeRabbit

* **Bug Fixes**
  * Enhanced path sanitization to prevent potential security vulnerabilities with protocol-relative URLs. Malformed paths containing repeated leading slashes are now safely normalized to relative path formats.

* **Tests**
  * Added test coverage for edge cases with repeated leading slashes in paths.
---

Repository rules:

- Change files only under `subject/src` and `subject/test`.
- Add or update tests in `subject/test` for your change. Import the library as `import { ... } from "../src"`, like the existing tests.
- Follow the style of the code around your change.
- Run the suite with `npm test`. Every test must pass.
