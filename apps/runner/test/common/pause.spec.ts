import { describe, expect, test } from 'vitest';
import { PauseUtils } from '../../src/common/utils/pause.utils';

// The pause of the Runner: a wait of some time, and a wait until a check holds.

// A pause that records each wait it was asked, and waits none.
class RecordedPause extends PauseUtils {
  readonly waited: number[] = [];

  override for(ms: number): Promise<void> {
    this.waited.push(ms);
    return Promise.resolve();
  }
}

describe('PauseUtils.until', () => {
  test('Given a check that holds at its third look, when it is waited for, then it is looked at three times, a pause between two looks', async () => {
    const pause = new RecordedPause();
    let looks = 0;

    await pause.until(() => {
      looks += 1;
      return looks === 3;
    }, 2_000);

    expect(looks).toBe(3);
    expect(pause.waited).toEqual([2_000, 2_000]);
  });

  test('Given a check that holds at once, when it is waited for, then nothing is waited', async () => {
    const pause = new RecordedPause();

    await pause.until(() => true, 2_000);

    expect(pause.waited).toEqual([]);
  });
});
