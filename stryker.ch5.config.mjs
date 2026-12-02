import base from './stryker.config.mjs';

export default {
  ...base,
  reporters: ['clear-text', 'json'],
  clearTextReporter: { reportTests: false },
  jsonReporter: { fileName: 'reports/ch5/mutation.json' },
  incrementalFile: 'reports/ch5/stryker-incremental.json',
  // The gate: Stryker exits 1 when the score is below break. 80 is 2.59 points under the 82.59% baseline.
  thresholds: { high: 90, low: 85, break: 80 },
};
