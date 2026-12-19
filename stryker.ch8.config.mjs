import base from './stryker.config.mjs';

export default {
  ...base,
  mutate: ['subject/src/query.ts'],
  reporters: ['clear-text', 'json'],
  clearTextReporter: { reportTests: false },
  jsonReporter: { fileName: 'reports/ch8/mutation.json' },
};
