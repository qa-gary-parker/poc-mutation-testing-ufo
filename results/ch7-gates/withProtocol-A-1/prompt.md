This repository holds the TypeScript library ufo. Its source is in `subject/src` and its tests are in `subject/test`.

Implement the change below, as a pull request that a maintainer would merge.

---
# fix(withProtocol): consider relative protocol

### 🔗 Linked issue

Resolve: #241 

### ❓ Type of change

- [ ] 📖 Documentation (updates to the documentation, readme, or JSdoc annotations)
- [ ] 🐞 Bug fix (a non-breaking change that fixes an issue)
- [x] 👌 Enhancement (improving an existing functionality like performance)
- [ ] ✨ New feature (a non-breaking change that adds functionality)
- [ ] 🧹 Chore (updates to the build process or auxiliary tools and libraries)
- [ ] ⚠️ Breaking change (fix or feature that would cause existing functionality to change)

### 📚 Description

Add protocol relative behaviour

Reference links on relative protocol

- <https://stackoverflow.com/a/9646435>
- <https://stackoverflow.com/questions/550038/is-it-valid-to-replace-http-with-in-a-script-src-http>
- <https://stackoverflow.com/a/960111>

### 📝 Checklist

- [x] I have linked an issue or discussion.
- [ ] I have updated the documentation accordingly.

## Linked issue: protocol relative when using `withProtocol`

### Describe the feature

Sometimes some links have relative protocol, and this the function still cannot deal with

```js
withProtocol('//example.com', 'ftp://')

/*
Expected: 'ftp://example.com'
Received: 'ftp:////example.com'
*/
```

### Additional information

- [X] Would you be willing to help implement this feature?
---

Repository rules:

- Change files only under `subject/src` and `subject/test`.
- Add or update tests in `subject/test` for your change. Import the library as `import { ... } from "../src"`, like the existing tests.
- Follow the style of the code around your change.
- Run the suite with `npm test`. Every test must pass.
