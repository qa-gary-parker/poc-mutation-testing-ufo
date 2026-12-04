import base from './stryker.config.mjs';

export default {
  ...base,
  vitest: { configFile: 'vitest.ch6.config.ts' },
  // Run every covering test, so the report lists each test that kills a mutant
  disableBail: true,
  jsonReporter: { fileName: 'reports/ch6/mutation.json' },
  htmlReporter: { fileName: 'reports/ch6/mutation.html' },
};
