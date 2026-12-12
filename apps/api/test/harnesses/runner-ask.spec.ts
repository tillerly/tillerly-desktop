import { describe, expect, test } from 'vitest';
import { HarnessUsageUtils } from '../../src/harnesses/utils/harness-usage.utils';
import { RunnerAskUtils } from '../../src/harnesses/utils/runner-ask.utils';

// What a change of the configuration asks the Runner again (`RunnerAskUtils`), and where a
// harness's usage view comes from (`HarnessUsageUtils`).
describe('RunnerAskUtils: what a change of the configuration asks the Runner again', () => {
  const asks = new RunnerAskUtils();

  test.each([
    [{ binaryPath: '/opt/claude' }, ['check', 'usage']],
    [{ binaryPath: null }, ['check', 'usage']],
    [{ authMode: 'api_key' as const }, ['check', 'usage']],
    [{ defaultModelId: 'model-1' }, []],
    [{}, []],
  ])('Given the change %j, when it is saved, then the Runner is asked %j', (change, expected) => {
    expect(asks.requestsOf(change)).toEqual(expected);
  });
});

describe("HarnessUsageUtils: where a harness's usage view comes from", () => {
  const usage = new HarnessUsageUtils();

  test.each([
    [{ authMode: 'api_key' as const, readable: true }, 'api_key'],
    [{ authMode: 'api_key' as const, readable: false }, 'api_key'],
    [{ authMode: 'account' as const, readable: false }, 'unsupported'],
    [{ authMode: 'account' as const, readable: true }, 'read'],
  ])('Given %j, when the view is built, then it comes from %s', (facts, expected) => {
    expect(usage.sourceOf(facts)).toBe(expected);
  });
});
