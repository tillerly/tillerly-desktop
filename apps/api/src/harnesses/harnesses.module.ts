import { Module } from '@nestjs/common';
import { CredentialsModule } from '../credentials/credentials.module';
import { MembersModule } from '../members/members.module';
import { RunnersModule } from '../runners/runners.module';
import { HarnessDescriptorsModule } from './descriptors/harness-descriptors.module';
import { HarnessMapper } from './harness.mapper';
import { HarnessRepository } from './harness.repository';
import { HarnessUsageService } from './harness-usage.service';
import { HarnessesController } from './harnesses.controller';
import { HarnessesService } from './harnesses.service';
import { PrismaHarnessRepository } from './prisma/prisma-harness.repository';
import { HarnessCatalogueUtils } from './utils/harness-catalogue.utils';
import { HarnessLoginUtils } from './utils/harness-login.utils';
import { HarnessReadinessUtils } from './utils/harness-readiness.utils';
import { HarnessSelectionUtils } from './utils/harness-selection.utils';
import { HarnessUsageUtils } from './utils/harness-usage.utils';
import { RunnerAskUtils } from './utils/runner-ask.utils';

// The harnesses on the API's side: the service, the usage service, the mapper, the readiness,
// login, selection, usage-source and ask rules, and the repository bound to its Prisma
// implementation. It exports the service, `HarnessDescriptorsModule` (`HarnessDescriptors`) and the
// usage service.
//
// It imports `CredentialsModule` (the harness API key), `HarnessDescriptorsModule`, `MembersModule`
// (the member guard of the routes) and `RunnersModule`.
@Module({
  // RunnersModule: the person's Runner is asked to check its harnesses and read the usage.
  imports: [CredentialsModule, HarnessDescriptorsModule, MembersModule, RunnersModule],
  controllers: [HarnessesController],
  providers: [
    HarnessesService,
    HarnessUsageService,
    HarnessMapper,
    HarnessCatalogueUtils,
    HarnessLoginUtils,
    HarnessReadinessUtils,
    HarnessSelectionUtils,
    HarnessUsageUtils,
    RunnerAskUtils,
    { provide: HarnessRepository, useClass: PrismaHarnessRepository },
  ],
  exports: [HarnessesService, HarnessDescriptorsModule, HarnessUsageService],
})
export class HarnessesModule {}
