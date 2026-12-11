import { PauseUtils } from '../../src/common/utils/pause.utils';

// A pause that does not wait: the waits of a test end at once, every method of PauseUtils kept.
class NoPause extends PauseUtils {
  override for(): Promise<void> {
    return Promise.resolve();
  }
}

export const noPause = (): PauseUtils => new NoPause();
