import base from './stryker.config.mjs';

// `mutate` is set on the command line to the line ranges a PR changed
export default {
  ...base,
  reporters: ['clear-text', 'json'],
  clearTextReporter: { reportTests: false },
  jsonReporter: { fileName: 'reports/ch7/mutation.json' },
};
