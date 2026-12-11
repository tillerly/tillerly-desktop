import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { RunsModule } from '../runs/runs.module';
import { AnswerListenerService } from './answer-listener.service';
import { SessionFailureListener } from './session-failure-listener.service';
import { FollowUpController } from './follow-up.controller';
import { FollowUpService } from './follow-up.service';
import { ReviewListenerService } from './review-listener.service';
import { FollowUpRulesUtils } from './utils/follow-up-rules.utils';
import { TicketAnswersUtils } from './utils/ticket-answers.utils';
import { ReviewCommentsUtils } from './utils/review-comments.utils';
import { WorkModule } from '../work/work.module';

// What starts the follow-up sessions of the resolvers (new PR comments, answers on the tracker, the human)
// lives beside the runs instead of in WorkModule, which the runs depend on.
@Module({
  imports: [ProjectsModule, RunsModule, WorkModule],
  controllers: [FollowUpController],
  providers: [
    ReviewListenerService,
    AnswerListenerService,
    SessionFailureListener,
    FollowUpService,
    FollowUpRulesUtils,
    TicketAnswersUtils,
    ReviewCommentsUtils,
  ],
})
export class FollowUpModule {}
