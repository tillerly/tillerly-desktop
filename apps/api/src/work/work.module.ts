import { Module, type Provider } from '@nestjs/common';
import { BuildMapper } from './builds/build.mapper';
import { BuildRepository } from './builds/build.repository';
import { BuildSyncService } from './builds/build-sync.service';
import { PrismaBuildRepository } from './builds/prisma/prisma-build.repository';
import { BuildStateUtils } from './builds/utils/build-state.utils';
import { BuildSyncFailureUtils } from './builds/utils/build-sync-failure.utils';
import { HumanActionMapper } from './human-actions/human-action.mapper';
import { HumanActionRepository } from './human-actions/human-action.repository';
import { HumanActionsService } from './human-actions/human-actions.service';
import { PrismaHumanActionRepository } from './human-actions/prisma/prisma-human-action.repository';
import { PullRequestSyncService } from './pull-request-sync/pull-request-sync.service';
import { PullRequestWalkService } from './pull-request-sync/pull-request-walk.service';
import { PullRequestMatchUtils } from './pull-request-sync/utils/pull-request-match.utils';
import { FollowedTicketRepository } from './tickets/followed-ticket.repository';
import { PrismaFollowedTicketRepository } from './tickets/prisma/prisma-followed-ticket.repository';
import { PrismaTicketRepository } from './tickets/prisma/prisma-ticket.repository';
import { TicketMapper } from './tickets/ticket.mapper';
import { TicketQueriesService } from './tickets/ticket-queries.service';
import { TicketRepository } from './tickets/ticket.repository';
import { TicketsService } from './tickets/tickets.service';
import { ClosureRulesUtils } from './tickets/utils/closure-rules.utils';
import { PlannedTicketUtils } from './tickets/utils/planned-ticket.utils';
import { ResolverTicketsUtils } from './tickets/utils/resolver-tickets.utils';
import { SessionTicketUtils } from './tickets/utils/session-ticket.utils';
import { TicketBranchUtils } from './tickets/utils/ticket-branch.utils';
import { TicketEventsUtils } from './tickets/utils/ticket-events.utils';
import { TicketOwnershipUtils } from './tickets/utils/ticket-ownership.utils';
import { TicketSessionsUtils } from './tickets/utils/ticket-sessions.utils';
import { TicketWaitingUtils } from './tickets/utils/ticket-waiting.utils';
import { WorkController } from './work.controller';
import { SessionStopsService } from './stops/session-stops.service';
import { AnswerRulesUtils } from './stops/utils/answer-rules.utils';

// The resolvers' tickets: what they hold, decide and are followed by (the pull request sync, the
// review and answer listeners read the followed ones).
const TICKETS: Provider[] = [
  TicketsService,
  TicketQueriesService,
  TicketMapper,
  ClosureRulesUtils,
  TicketOwnershipUtils,
  TicketSessionsUtils,
  TicketEventsUtils,
  TicketWaitingUtils,
  PlannedTicketUtils,
  ResolverTicketsUtils,
  TicketBranchUtils,
  SessionTicketUtils,
  { provide: TicketRepository, useClass: PrismaTicketRepository },
  { provide: FollowedTicketRepository, useClass: PrismaFollowedTicketRepository },
];

// What the agents ask of the human.
const HUMAN_ACTIONS: Provider[] = [
  HumanActionsService,
  HumanActionMapper,
  { provide: HumanActionRepository, useClass: PrismaHumanActionRepository },
];

// A resolver's session that stops asks its member, not the ticket (D159).
const STOPS: Provider[] = [SessionStopsService, AnswerRulesUtils];

// The CI builds of the open pull requests' head commits.
const BUILDS: Provider[] = [
  BuildSyncService,
  BuildMapper,
  BuildStateUtils,
  BuildSyncFailureUtils,
  { provide: BuildRepository, useClass: PrismaBuildRepository },
];

// The pull requests of the tickets, followed on the code host: the pull request watch's walk and its
// sync (D192), whose loop is FollowUpModule's.
const PULL_REQUEST_SYNC: Provider[] = [
  PullRequestWalkService,
  PullRequestSyncService,
  PullRequestMatchUtils,
];

// The module of the Delivery context, by family: the tickets, the human actions, the stops (D159),
// the builds and the pull request sync — the last two pull-request-follow-up's.
@Module({
  controllers: [WorkController],
  providers: [TICKETS, HUMAN_ACTIONS, STOPS, BUILDS, PULL_REQUEST_SYNC].flat(),
  exports: [
    TicketsService,
    TicketQueriesService,
    PullRequestWalkService,
    PullRequestSyncService,
    HumanActionsService,
    SessionStopsService,
    TicketSessionsUtils,
    TicketBranchUtils,
    SessionTicketUtils,
    BuildStateUtils,
  ],
})
export class WorkModule {}
