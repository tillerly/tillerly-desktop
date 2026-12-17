import { Module } from '@nestjs/common';
import { RunsModule } from '../runs/runs.module';
import { AnswerListenerService } from './answer-listener.service';
import { SessionFailureListener } from './session-failure-listener.service';
import { FollowUpController } from './follow-up.controller';
import { FollowUpService } from './follow-up.service';
import { PullRequestWatchService } from './pull-request-watch.service';
import { ReviewListenerService } from './review-listener.service';
import { FollowUpRulesUtils } from './utils/follow-up-rules.utils';
import { TicketAnswersUtils } from './utils/ticket-answers.utils';
import { ReviewCommentsUtils } from './utils/review-comments.utils';
import { WaitingTicketsUtils } from './utils/waiting-tickets.utils';
import { WorkModule } from '../work/work.module';

// What starts the follow-up sessions of the resolvers (new PR comments, answers on the tracker, the human)
// lives beside the runs instead of in WorkModule, which the runs depend on. The pull request watch
// lives here too (D192): its review listener queues sessions, and its walk and its sync are WorkModule's.
@Module({
  imports: [RunsModule, WorkModule],
  controllers: [FollowUpController],
  providers: [
    PullRequestWatchService,
    ReviewListenerService,
    AnswerListenerService,
    SessionFailureListener,
    FollowUpService,
    FollowUpRulesUtils,
    TicketAnswersUtils,
    ReviewCommentsUtils,
    WaitingTicketsUtils,
  ],
})
export class FollowUpModule {}
