import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { UsersModule } from '../users/users.module';
import { PrismaRunnerRepository } from './prisma/prisma-runner.repository';
import { RunnerMapper } from './runner.mapper';
import { RunnerPairingController } from './runner-pairing.controller';
import { RunnerOwnersService } from './runner-owners.service';
import { RunnerPresenceService } from './runner-presence.service';
import { RunnerRepository } from './runner.repository';
import { RunnerTokenGuard } from './runner-token.guard';
import { RunnersController } from './runners.controller';
import { RunnersService } from './runners.service';
import { RunnerSecretsUtils } from './utils/runner-secrets.utils';
import { RunnerAnswerUtils } from './utils/runner-answer.utils';
import { RunnerWaitUtils } from './utils/runner-wait.utils';
import { RunnerProtocolUtils } from './utils/runner-protocol.utils';

// The people's Runners (D54, D175: one per person, serving every tenant of theirs): pairing, tokens,
// revocation, presence, and whose a member's work's Runner is (RunnerOwnersService). The Runner process and the
// protocol it speaks are runner/ and runs/remote-runner/, which use this module's guard and presence.

@Module({
  imports: [MembersModule, UsersModule],
  controllers: [RunnersController, RunnerPairingController],
  providers: [
    RunnersService,
    RunnerPresenceService,
    RunnerOwnersService,
    RunnerMapper,
    RunnerSecretsUtils,
    RunnerWaitUtils,
    RunnerAnswerUtils,
    RunnerProtocolUtils,
    RunnerTokenGuard,
    { provide: RunnerRepository, useClass: PrismaRunnerRepository },
  ],
  exports: [
    RunnersService,
    RunnerPresenceService,
    RunnerOwnersService,
    RunnerTokenGuard,
    RunnerSecretsUtils,
    RunnerAnswerUtils,
  ],
})
export class RunnersModule {}
