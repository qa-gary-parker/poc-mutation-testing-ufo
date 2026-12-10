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

const unwrap = (n) => (n?.type === 'TSAsExpression' || n?.type === 'TSSatisfiesExpression' ? unwrap(n.expression) : n);

// `lines` limits the change to chains that start on those 1-based lines; without it, every chain changes.
export function weaken(source, lines) {
  const ast = parse(source, { sourceType: 'module', plugins: ['typescript'] });
  const edits = [];
  const handled = new Set();
  let rows = 0;
  let copied = 0;
  const added = (n) => lines.has(n.loc.start.line);

  // Rows added to an existing table move into a copy of its for-of loop, and the copy's assertions go
  const tables = (stmts) => {
    for (const stmt of stmts) {
      if (stmt.type !== 'VariableDeclaration') continue;
      for (const decl of stmt.declarations) {
        const arr = unwrap(decl.init);
        if (decl.id.type !== 'Identifier' || arr?.type !== 'ArrayExpression' || added(arr)) continue;
        const els = arr.elements.filter((e) => e && added(e));
        if (!els.length) continue;
        handled.add(arr);
        const loops = stmts.filter((s) => s.type === 'ForOfStatement' && s.right.type === 'Identifier' && s.right.name === decl.id.name);
        if (!loops.length) throw new Error(`no for-of loop over ${decl.id.name} for its added rows`);
        arr.elements.forEach((e, i) => {
          if (!e || !added(e)) return;
          const next = arr.elements[i + 1];
          let end = next ? next.start : e.end;
          if (!next && source.slice(e.end).trimStart().startsWith(',')) end = source.indexOf(',', e.end) + 1;
          edits.push({ start: e.start, end, text: '' });
        });
        const literal = `[${els.map((e) => source.slice(e.start, e.end)).join(', ')}]`;
        for (const loop of loops) {
          const text = source.slice(loop.start, loop.right.start) + literal + source.slice(loop.right.end, loop.end);
          const inner = weaken(text);
          copied += inner.replaced;
          edits.push({ start: loop.end, end: loop.end, text: `\n${inner.code}` });
        }
        rows += els.length;
      }
    }
  };

  const visit = (node) => {
    if (!node || typeof node.type !== 'string') return;
    if (lines && Array.isArray(node.body)) tables(node.body);
    if (node.type === 'ArrayExpression') {
      if (handled.has(node)) return;
      if (lines && !added(node) && node.elements.some((e) => e && added(e))) throw new Error('rows added to an array that is not a const table with a for-of loop');
    }
    const root = node.type === 'CallExpression' ? chainRoot(node) : null;
    if (root) {
      if (!lines || lines.has(node.loc.start.line)) edits.push({ start: node.start, end: node.end, text: replacement(source, root), chain: true });
      return;
    }
    for (const value of Object.values(node)) {
      for (const child of Array.isArray(value) ? value : [value]) if (child && typeof child === 'object') visit(child);
    }
  };
  visit(ast.program);
  const code = edits.sort((a, b) => b.start - a.start).reduce((s, e) => s.slice(0, e.start) + e.text + s.slice(e.end), source);
  return { code, replaced: edits.filter((e) => e.chain).length + copied, rows };
}
