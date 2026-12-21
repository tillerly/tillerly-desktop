import { Module } from '@nestjs/common';
import { HarnessDescriptorsModule } from '../harnesses/descriptors/harness-descriptors.module';
import { RunRefusalsModule } from '../runs/refusals/run-refusals.module';
import { PoliciesController } from './policies.controller';
import { PoliciesService } from './policies.service';
import { PolicyMapper } from './policy.mapper';
import { PolicyQueriesService } from './policy-queries.service';
import { PolicyRefusalsService } from './policy-refusals.service';
import { PolicyRulesService } from './policy-rules.service';
import { PolicyRepository } from './policy.repository';
import { PrismaPolicyRepository } from './prisma/prisma-policy.repository';
import { CodeGrantsUtils } from './utils/code-grants.utils';
import { DestinationLimitsUtils } from './utils/destination-limits.utils';
import { PolicyLimitsUtils } from './utils/policy-limits.utils';
import { PolicyPromptUtils } from './utils/policy-prompt.utils';
import { PolicyRefusalsUtils } from './utils/policy-refusals.utils';

// A member's Policy (D153): what their sessions may do beyond the code's permissions. The connectors
// its tool rules are on, and their tools read live, come from the global ConnectorsModule; what an
// agent's sessions were refused from RunRefusalsModule (D155), which imports nothing — RunsModule
// imports this module. The run planner reads it through PolicyQueriesService and tells a session of it
// through PolicyPromptUtils; a Permission request answered Always writes its rule through
// PolicyRulesService (D154).
@Module({
  imports: [RunRefusalsModule, HarnessDescriptorsModule],
  controllers: [PoliciesController],
  providers: [
    PoliciesService,
    PolicyRefusalsService,
    PolicyQueriesService,
    PolicyRulesService,
    PolicyMapper,
    PolicyLimitsUtils,
    DestinationLimitsUtils,
    PolicyPromptUtils,
    CodeGrantsUtils,
    PolicyRefusalsUtils,
    { provide: PolicyRepository, useClass: PrismaPolicyRepository },
  ],
  exports: [PolicyQueriesService, PolicyRulesService, PolicyPromptUtils],
})
export class PoliciesModule {}
