import { describe, expect, test } from 'vitest';
import { HelloRunsUtils } from '../../src/runs/remote-runner/utils/hello-runs.utils';

// HelloRunsUtils.sort: a hello's runs, against those this process follows and those it ended while
// the Runner was away, sorted into lost, taken up, to stop and unknown; a hello reporting none
// loses every run followed and asks nothing else.

const TOKEN = 'a'.repeat(32);
const reportedOf = (...runIds: string[]) => runIds.map((runId) => ({ runId, runToken: TOKEN }));

describe('HelloRunsUtils.sort', () => {
  test('Given runs followed, ended and unknown here, when a Runner reports some of them, then each is lost, taken up, to stop or unknown', () => {
    const sorted = new HelloRunsUtils().sort({
      reported: reportedOf('followed-back', 'ended-here', 'earlier-api'),
      followed: new Set(['followed-back', 'followed-gone']),
      released: new Set(['ended-here', 'ended-unreported']),
    });

    expect(sorted).toEqual({
      lost: ['followed-gone'],
      takenUp: ['followed-back'],
      stopped: ['ended-here'],
      unknown: reportedOf('earlier-api'),
    });
  });

  test('Given a Runner that reports no run, when its hello is sorted, then every run followed here is lost and nothing else is asked', () => {
    const sorted = new HelloRunsUtils().sort({
      reported: [],
      followed: new Set(['run-1', 'run-2']),
      released: new Set(['run-3']),
    });

    expect(sorted).toEqual({ lost: ['run-1', 'run-2'], takenUp: [], stopped: [], unknown: [] });
  });
});
