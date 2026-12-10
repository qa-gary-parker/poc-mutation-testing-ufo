// Chapter 7: turns a PR's tests into the seeded weak PR. Every expect(X).matcher(...) chain becomes a bare evaluation of X,
// so the code under test still runs and nothing is checked.
import { parse } from '@babel/parser';

const isFn = (n) => n?.type === 'ArrowFunctionExpression' || n?.type === 'FunctionExpression';
const isExpect = (c) => c.callee.type === 'Identifier' && c.callee.name === 'expect';
const isSoft = (c) => c.callee.type === 'MemberExpression' && c.callee.object.name === 'expect' && c.callee.property.name === 'soft';

// The expect(...) call at the root of a matcher chain, and whether the chain goes through .rejects or .resolves
function chainRoot(node) {
  let n = node;
  let async = false;
  while (n) {
    if (n.type === 'CallExpression') {
      if (isExpect(n) || isSoft(n)) return n === node ? null : { call: n, async };
      n = n.callee;
    } else if (n.type === 'MemberExpression') {
      if (['rejects', 'resolves'].includes(n.property.name)) async = true;
      n = n.object;
    } else return null;
  }
  return null;
}

function replacement(source, { call, async }) {
  const x = call.arguments[0];
  if (!x) return 'void 0';
  const text = `(${source.slice(x.start, x.end)})`;
  if (isFn(x)) return async ? `(async () => { try { await ${text}(); } catch {} })()` : `(() => { try { ${text}(); } catch {} })()`;
  return async ? `(async () => { try { await ${text}; } catch {} })()` : `void ${text}`;
}

// `lines` limits the change to chains that start on those 1-based lines; without it, every chain changes.
export function weaken(source, lines) {
  const ast = parse(source, { sourceType: 'module', plugins: ['typescript'] });
  const edits = [];
  const visit = (node) => {
    if (!node || typeof node.type !== 'string') return;
    const root = node.type === 'CallExpression' ? chainRoot(node) : null;
    if (root) {
      if (!lines || lines.has(node.loc.start.line)) edits.push({ start: node.start, end: node.end, text: replacement(source, root) });
      return;
    }
    for (const value of Object.values(node)) {
      for (const child of Array.isArray(value) ? value : [value]) if (child && typeof child === 'object') visit(child);
    }
  };
  visit(ast.program);
  const code = edits.sort((a, b) => b.start - a.start).reduce((s, e) => s.slice(0, e.start) + e.text + s.slice(e.end), source);
  return { code, replaced: edits.length };
}
