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
