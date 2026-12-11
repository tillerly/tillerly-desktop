import { Module } from '@nestjs/common';
import { RunnerCommonModule } from '../common/runner-common.module';
import { RunnerConfigModule } from '../config/config.module';
import { RunnerCredentialsUtils } from '../control-plane/utils/runner-credentials.utils';
import { MachineConfirmationsService } from './machine-confirmations.service';
import { MachineKeyService } from './machine-key.service';
import { PolicyCommandsService } from './policy-commands.service';
import { ConfirmationLinesUtils } from './utils/confirmation-lines.utils';

// tillerly-runner policy confirm, in an application of its own (main.ts): no pairing, no connection,
// no server — only the pairing's credentials read, which its confirmations belong to.
@Module({
  imports: [RunnerCommonModule, RunnerConfigModule],
  providers: [
    MachineConfirmationsService,
    MachineKeyService,
    ConfirmationLinesUtils,
    RunnerCredentialsUtils,
    PolicyCommandsService,
  ],
})
export class PolicyCommandsModule {}
