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
}
