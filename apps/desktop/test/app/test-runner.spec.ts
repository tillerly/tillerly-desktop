import { describe, expect, test } from 'vitest';
import { TestRunnerUtils } from '../../src/app/utils/test-runner.utils';
// The Runner the end-to-end tests stand in (D200): honoured only by an application not installed,
// and only when both its Node and its script are named.

const NAMED = {
  TILLERLY_TEST_RUNNER_NODE: '/usr/bin/node',
  TILLERLY_TEST_RUNNER_SCRIPT: '/repo/e2e/vendors/fake-runner.mts',
};

describe('The Runner the end-to-end tests stand in (D200)', () => {
  test('Given an application not installed whose environment names the Node and the script, when its Runner is chosen, then it is that program', () => {
    expect(new TestRunnerUtils().programOf({ packaged: false, environment: NAMED })).toEqual({
      node: '/usr/bin/node',
      script: '/repo/e2e/vendors/fake-runner.mts',
    });
  });

  test('Given Tillerly Desktop installed, when its environment names a test Runner, then it is never honoured', () => {
    expect(new TestRunnerUtils().programOf({ packaged: true, environment: NAMED })).toBeNull();
  });

  test.each([
    ['the Node alone', { TILLERLY_TEST_RUNNER_NODE: '/usr/bin/node' }],
    ['the script alone', { TILLERLY_TEST_RUNNER_SCRIPT: '/repo/e2e/vendors/fake-runner.mts' }],
    ['empty values', { TILLERLY_TEST_RUNNER_NODE: '', TILLERLY_TEST_RUNNER_SCRIPT: '' }],
  ])(
    'Given an application not installed whose environment names %s, when its Runner is chosen, then there is none',
    (_case, environment) => {
      expect(new TestRunnerUtils().programOf({ packaged: false, environment })).toBeNull();
    },
  );
});
