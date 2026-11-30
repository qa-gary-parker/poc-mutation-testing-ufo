export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.subject.config.ts' },
  // index.ts only re-exports the other modules
  mutate: ['subject/src/**/*.ts', '!subject/src/index.ts'],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'json', 'html'],
  ignorePatterns: ['results', 'tests'],
};
