// Chapter 8: `<bundle.mjs> <expression>` evaluates a witness against one bundled query.ts and prints the result as JSON.
const [bundle, expression] = process.argv.slice(2);
const { parseQuery, encodeQueryItem, stringifyQuery } = await import(bundle);
const show = (v) => JSON.stringify(v, (_, x) => (x === undefined ? '__undefined__' : typeof x === 'number' && !Number.isFinite(x) ? String(x) : x));
let out;
try {
  out = { value: show(new Function('parseQuery', 'encodeQueryItem', 'stringifyQuery', `return (${expression});`)(parseQuery, encodeQueryItem, stringifyQuery)) };
} catch (e) {
  out = { error: `${e?.name}: ${e?.message}` };
}
console.log(JSON.stringify(out));
