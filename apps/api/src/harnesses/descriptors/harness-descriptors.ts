import { Inject, Injectable } from '@nestjs/common';
import { HarnessDescriptor } from './harness-descriptor.port';
import { HarnessRegistry } from './harness-registry';
import { HARNESS_DESCRIPTORS } from '../harnesses.constants';

// The harnesses the API can schedule sessions on, by key.
@Injectable()
export class HarnessDescriptors extends HarnessRegistry<HarnessDescriptor> {
  constructor(@Inject(HARNESS_DESCRIPTORS) descriptors: readonly HarnessDescriptor[]) {
    super(descriptors);
  }

  // The prefixes of the variables any harness reads its own settings from: a command secret sets none
  // of them, whichever harness its member runs, now or later (D225).
  reservedEnvPrefixes(): string[] {
    return this.all().flatMap((harness) => Array.from(harness.reservedEnvPrefixes));
  }
}
