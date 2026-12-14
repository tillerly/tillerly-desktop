import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { UsersModule } from '../users/users.module';
import { PrismaRunnerRepository } from './prisma/prisma-runner.repository';
import { RunnerMapper } from './runner.mapper';
import { RunnerPairingController } from './runner-pairing.controller';
import { RunnerOwnersService } from './runner-owners.service';
import { RunnerPresenceService } from './runner-presence.service';
import { RunnerStreamsService } from './runner-streams.service';
import { RunnerRepository } from './runner.repository';
import { RunnerTokenGuard } from './runner-token.guard';
import { RunnersController } from './runners.controller';
import { RunnersService } from './runners.service';
import { RunnerSecretsUtils } from './utils/runner-secrets.utils';
import { RunnerAnswerUtils } from './utils/runner-answer.utils';
import { RunnerAskEventsUtils } from './utils/runner-ask-events.utils';
import { RunnerWaitUtils } from './utils/runner-wait.utils';
import { RunnerProtocolUtils } from './utils/runner-protocol.utils';

// The people's Runners (D54, D175: one per person, serving every tenant of theirs): pairing, tokens,
// revocation, whose a member's work's Runner is (RunnerOwnersService), and each person's stream with
// its phase, the presence read from it and the asks written on it (D194) — below every module that
// writes on it. What runs on the stream, the jobs followed and the routes the Runner calls are
// runs/remote-runner/'s, which use this module's guard and streams.
@Module({
  imports: [MembersModule, UsersModule],
  controllers: [RunnersController, RunnerPairingController],
  providers: [
    RunnersService,
    RunnerPresenceService,
    RunnerStreamsService,
    RunnerOwnersService,
    RunnerMapper,
    RunnerSecretsUtils,
    RunnerWaitUtils,
    RunnerAnswerUtils,
    RunnerAskEventsUtils,
    RunnerProtocolUtils,
    RunnerTokenGuard,
    { provide: RunnerRepository, useClass: PrismaRunnerRepository },
  ],
  exports: [
    RunnersService,
    RunnerPresenceService,
    RunnerStreamsService,
    RunnerOwnersService,
    RunnerTokenGuard,
    RunnerAnswerUtils,
  ],
})
export class RunnersModule {}
