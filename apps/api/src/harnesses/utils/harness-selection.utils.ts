import { Injectable } from '@nestjs/common';
import { DEFAULT_HARNESS_KEY } from '../harnesses.constants';
import type { HarnessMachineRecord } from '../harnesses.interface';

// Which harness a member's agents run on (D44): the one they selected, else the catalogue's default
// (Claude Code), so that a member who never opened the Harness page has one.
@Injectable()
export class HarnessSelectionUtils {
  // Each harness of the member's list, `selected` as it is for them.
  resolved<T extends HarnessMachineRecord>(harnesses: readonly T[]): T[] {
    const chose = harnesses.some((harness) => harness.selected);
    return harnesses.map((harness) => ({
      ...harness,
      selected: chose ? harness.selected : harness.key === DEFAULT_HARNESS_KEY,
    }));
  }

  // The key of the harness a member who selected none runs on.
  defaultKey(): string {
    return DEFAULT_HARNESS_KEY;
  }
}
