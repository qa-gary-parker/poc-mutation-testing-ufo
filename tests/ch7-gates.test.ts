import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { addedLines, applyPatch, coverageGate, installGateFiles, makeTaskClone, mutationGate, prPatch } from '../scripts/ch7-lib.mjs';

// A hand-made PR on the filterQuery task: the upstream implementation plus tests that we write here, not the weaken transform
const srcOnly = (patch: string) => patch.split(/^(?=diff --git )/m).filter((s) => s.includes('subject/src/')).join('');
const HEAD = 'import { describe, expect, it } from "vitest";\nimport { filterQuery } from "../src";\nconst p = (k: string) => k !== "bar";\n';
const NO_ASSERTIONS = `${HEAD}describe("filterQuery", () => { it("runs", () => { filterQuery("/foo", p); filterQuery("/foo?bar=1&baz=2", p); filterQuery("/foo?bar=1", p); filterQuery("mailto:a@b.com", p); }); });\n`;
const WITH_ASSERTIONS = `${HEAD}describe("filterQuery", () => { it("filters", () => {
  expect(filterQuery("/foo", p)).toBe("/foo");
  expect(filterQuery("/foo?bar=1&baz=2", p)).toBe("/foo?baz=2");
  expect(filterQuery("/foo?bar=1", p)).toBe("/foo");
  expect(filterQuery("mailto:a@b.com", p)).toBe("mailto:a@b.com");
}); });\n`;

function gates(test: string) {
  const dir = makeTaskClone('filterQuery');
  try {
    applyPatch(dir, srcOnly(readFileSync(join('tasks', 'ch7', 'filterQuery', 'human.patch'), 'utf8')));
    writeFileSync(join(dir, 'subject', 'test', 'hand-made.test.ts'), test);
    prPatch(dir);
    const added = addedLines(dir);
    installGateFiles(dir);
    return { coverage: coverageGate(dir, added), mutation: mutationGate(dir, added) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('chapter 7: the gates on a hand-made PR', () => {
  let weak: ReturnType<typeof gates>;
  let strong: ReturnType<typeof gates>;
  beforeAll(() => {
    weak = gates(NO_ASSERTIONS);
    strong = gates(WITH_ASSERTIONS);
  }, 180_000);

  it('passes the coverage gate and fails the mutation-diff gate when the tests assert nothing', () => {
    expect(weak.coverage.pass).toBe(true);
    expect(weak.coverage.coveredLines).toBe(weak.coverage.changedLines);
    expect(weak.coverage.changedLines).toBeGreaterThan(0);
    expect(weak.mutation.noMutants).toBe(false);
    expect(weak.mutation.pass).toBe(false);
    expect(weak.mutation.mutants.killed).toBe(0);
  });

  it('passes both gates when the same calls are asserted', () => {
    expect(strong.coverage.pass).toBe(true);
    expect(strong.mutation.mutants.survived + strong.mutation.mutants.noCoverage).toBe(0);
    expect(strong.mutation.score).toBe(100);
    expect(strong.mutation.pass).toBe(true);
  });
});
