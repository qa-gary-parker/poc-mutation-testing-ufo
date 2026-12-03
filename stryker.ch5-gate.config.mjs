import ch5 from './stryker.ch5.config.mjs';

export default {
  ...ch5,
  thresholds: { ...ch5.thresholds, break: 90 },
};
