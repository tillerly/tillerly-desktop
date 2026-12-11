import { Inject, Injectable } from '@nestjs/common';
import { HarnessAdapter } from './harness.port';
import { HarnessRegistry } from './harness-registry';
import { HARNESS_ADAPTERS } from './harnesses.constants';

// The harnesses the Runner can run, by key.
@Injectable()
export class HarnessAdapters extends HarnessRegistry<HarnessAdapter> {
  constructor(@Inject(HARNESS_ADAPTERS) adapters: readonly HarnessAdapter[]) {
    super(adapters);
  }
}
