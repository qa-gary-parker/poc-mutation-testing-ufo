// The two tests the post suggests. scripts/verify-snippets.mjs runs them against ufo and against each mutant.
import { expect, it } from 'vitest';

const { parseQuery, isScriptProtocol } = await import(`../reports/snippets/${process.env.SRC}/index.ts`);

it('drops __proto__ and constructor keys', () => {
  expect(parseQuery('__proto__=x&constructor=y&a=1')).toEqual({ a: '1' });
});

it('https: is not a script protocol', () => {
  expect(isScriptProtocol('https:')).toBe(false);
});
