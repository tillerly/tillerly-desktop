import { Module } from '@nestjs/common';
import { ClaudeHarnessAdapter } from './claude/claude-harness.adapter';
import { ClaudeBinaryUtils } from './claude/utils/claude-binary.utils';
import { ClaudeEventParserUtils } from './claude/utils/claude-event-parser.utils';
import { ClaudeGuidanceUtils } from './claude/utils/claude-guidance.utils';
import { ClaudeVersionUtils } from './claude/utils/claude-version.utils';
import { ClaudeExternalImportsUtils } from './claude/utils/claude-external-imports.utils';
import { ClaudeFileRulesUtils } from './claude/utils/claude-file-rules.utils';
import { ClaudePermissionsUtils } from './claude/utils/claude-permissions.utils';
import { ClaudeProjectServersUtils } from './claude/utils/claude-project-servers.utils';
import { ClaudeServerListService } from './claude/claude-server-list.service';
import { ClaudeSettingsUtils } from './claude/utils/claude-settings.utils';
import { ClaudeUsageUtils } from './claude/utils/claude-usage.utils';
import type { HarnessAdapter } from './harness.port';
import { HarnessAdapters } from './harness-adapters';
import { ClaudeServerNameUtils } from './claude/utils/claude-server-name.utils';
import { HARNESS_ADAPTERS } from './harnesses.constants';

const CLAUDE = [
  ClaudeHarnessAdapter,
  ClaudeBinaryUtils,
  ClaudeEventParserUtils,
  ClaudeFileRulesUtils,
  ClaudeGuidanceUtils,
  ClaudePermissionsUtils,
  ClaudeProjectServersUtils,
  ClaudeServerListService,
  ClaudeSettingsUtils,
  ClaudeUsageUtils,
  ClaudeServerNameUtils,
  ClaudeVersionUtils,
  ClaudeExternalImportsUtils,
];

// The harness adapters the Runner runs a job with, and their registry. ProcessUtils and JsonFileService
// come from RunnerCommonModule, global.
@Module({
  providers: [
    ...CLAUDE,
    // A second harness is one adapter here, and one more class in its folder.
    {
      provide: HARNESS_ADAPTERS,
      useFactory: (claude: ClaudeHarnessAdapter): HarnessAdapter[] => [claude],
      inject: [ClaudeHarnessAdapter],
    },
    HarnessAdapters,
  ],
  exports: [HarnessAdapters],
})
export class HarnessAdaptersModule {}
