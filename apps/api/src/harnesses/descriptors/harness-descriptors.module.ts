import { Module } from '@nestjs/common';
import { ClaudeHarnessDescriptor } from '../claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../claude/utils/claude-server-name.utils';
import type { HarnessDescriptor } from './harness-descriptor.port';
import { HarnessDescriptors } from './harness-descriptors';
import { HARNESS_DESCRIPTORS } from '../harnesses.constants';

const CLAUDE = [ClaudeHarnessDescriptor, ClaudeServerNameUtils];

// What the API knows of each harness without running it, which it schedules on: its descriptors. The
// Runner runs the adapter of the same key (HarnessAdaptersModule, apps/runner).
@Module({
  providers: [
    ...CLAUDE,
    // A second harness is one descriptor here, and one more class in its folder.
    {
      provide: HARNESS_DESCRIPTORS,
      useFactory: (claude: ClaudeHarnessDescriptor): HarnessDescriptor[] => [claude],
      inject: [ClaudeHarnessDescriptor],
    },
    HarnessDescriptors,
  ],
  exports: [HarnessDescriptors, ...CLAUDE],
})
export class HarnessDescriptorsModule {}
