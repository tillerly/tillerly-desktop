import { Module } from '@nestjs/common';
import { PoliciesModule } from '../policies/policies.module';
import { PromptRendererUtils } from '../runs/utils/prompt-renderer.utils';
import { CustomPromptMapper } from './custom-prompt.mapper';
import { CustomPromptRepository } from './custom-prompt.repository';
import { CustomPromptsController } from './custom-prompts.controller';
import { CustomPromptsService } from './custom-prompts.service';
import { PrismaCustomPromptRepository } from './prisma/prisma-custom-prompt.repository';
import { PrismaPromptRevisionRepository } from './prisma/prisma-prompt-revision.repository';
import { PromptRevisionMapper } from './prompt-revision.mapper';
import { PromptRevisionRepository } from './prompt-revision.repository';
import { PromptRevisionsController } from './prompt-revisions.controller';
import { PromptRevisionsService } from './prompt-revisions.service';
import { BuiltinPromptBlockRepository } from './prompt-blocks/builtin-prompt-block.repository';
import { BuiltinPromptBlocksService } from './prompt-blocks/builtin-prompt-blocks.service';
import { PrismaBuiltinPromptBlockRepository } from './prompt-blocks/prisma/prisma-builtin-prompt-block.repository';
import { PrismaPromptBlockRepository } from './prompt-blocks/prisma/prisma-prompt-block.repository';
import { PromptBlockMapper } from './prompt-blocks/prompt-block.mapper';
import { PromptBlockRepository } from './prompt-blocks/prompt-block.repository';
import { PromptBlocksController } from './prompt-blocks/prompt-blocks.controller';
import { PromptBlocksService } from './prompt-blocks/prompt-blocks.service';
import { CustomPromptRulesUtils } from './utils/custom-prompt-rules.utils';
import { DefaultPromptsUtils } from './utils/default-prompts.utils';
import { EffectivePromptUtils } from './utils/effective-prompt.utils';
import { PromptBlockRulesUtils } from './utils/prompt-block-rules.utils';

// A member's Custom prompts — their drafts, versions and active ones —, the Default prompts'
// revisions, and the Prompt Studio's library of blocks (prompt-blocks/): the built-in blocks,
// whose use cases BuiltinPromptBlocksService answers the platform, and each member's own. It imports
// PoliciesModule alone — which imports nothing of RunsModule nor of PlatformModule —, so that
// RunsModule and PlatformModule may import it: the run planner reads the Default prompts through
// DefaultPromptsUtils, a member's active version through CustomPromptsService.activeVersionOf, and
// composes the two with EffectivePromptUtils. The library reads what the member's Policy adds
// after each actor's prompt through PolicyQueriesService and PolicyPromptUtils, as the run planner
// does. PromptRendererUtils is provided here too, for its
// placeholdersOf: RunsModule's, stateless, and providing it here keeps the module below RunsModule.
// BootstrapService records the revisions at every start (PromptRevisionsService); nothing at start
// reads or writes the blocks.
@Module({
  imports: [PoliciesModule],
  controllers: [CustomPromptsController, PromptRevisionsController, PromptBlocksController],
  providers: [
    CustomPromptsService,
    CustomPromptMapper,
    CustomPromptRulesUtils,
    DefaultPromptsUtils,
    EffectivePromptUtils,
    PromptRendererUtils,
    PromptRevisionsService,
    PromptRevisionMapper,
    PromptBlocksService,
    BuiltinPromptBlocksService,
    PromptBlockMapper,
    PromptBlockRulesUtils,
    { provide: CustomPromptRepository, useClass: PrismaCustomPromptRepository },
    { provide: PromptRevisionRepository, useClass: PrismaPromptRevisionRepository },
    { provide: PromptBlockRepository, useClass: PrismaPromptBlockRepository },
    { provide: BuiltinPromptBlockRepository, useClass: PrismaBuiltinPromptBlockRepository },
  ],
  exports: [
    CustomPromptsService,
    DefaultPromptsUtils,
    EffectivePromptUtils,
    PromptRevisionsService,
    BuiltinPromptBlocksService,
  ],
})
export class CustomPromptsModule {}
