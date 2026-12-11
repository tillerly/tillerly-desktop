import { Injectable } from '@nestjs/common';
import type { PlannableRun } from '../../runs.interface';
import type { TargetTicket } from '../../runs.types';
import { FOLLOW_UP_BY_STATUS } from '../../../work/work.constants';
import type { FollowUpKind } from '../../../work/work.types';
import type { ResolverTicketInput, TicketSource } from '../planning.interface';

// The ticket a resolver session is for, built from the run its queue read: the kind of a ticket it
// resumes is asked of the caller (the one it was planned as), the rest is the run's.
@Injectable()
export class ResolverTicketUtils {
  // Where a resolver session's ticket comes from, in the order the sources are tried: its planned
  // ticket (a Builder ticket's T1 included), the ticket it follows up, else none: it only follows its
  // pull requests.
  private readonly sources: readonly TicketSource[] = [
    {
      applies: (run) => Boolean(run.planTicket?.ticketKey),
      target: ({ run }) => Promise.resolve(this.plannedTicket(run)),
    },
    {
      applies: (run) => run.followUpTicket !== null,
      target: (input) => this.followedUpTicket(input),
    },
    { applies: () => true, target: () => Promise.resolve(null) },
  ];

  // A follow-up session is what the ticket's status and head build make it (FOLLOW_UP_BY_STATUS, the
  // rule Resume and the dashboard read): it resumes the ticket, fixes its build, or answers its
  // review.
  private readonly followUpTargets: Record<
    FollowUpKind,
    (input: ResolverTicketInput) => Promise<TargetTicket | null>
  > = {
    resume: (input) => this.resumedTicket(input),
    fix_build: ({ run }) => Promise.resolve(this.fixedBuildTicket(run)),
    review: ({ run }) => Promise.resolve(this.reviewedTicket(run)),
  };

  async of(input: ResolverTicketInput): Promise<TargetTicket | null> {
    return (await this.sources.find((source) => source.applies(input.run))?.target(input)) ?? null;
  }

  private plannedTicket({ planTicket }: PlannableRun): TargetTicket | null {
    return planTicket?.ticketKey
      ? {
          source: 'plan',
          key: planTicket.ticketKey,
          position: planTicket.position,
          type: planTicket.type,
          planTitle: planTicket.planTitle,
          branch: planTicket.branch,
        }
      : null;
  }

  private followedUpTicket(input: ResolverTicketInput): Promise<TargetTicket | null> {
    const ticket = input.run.followUpTicket;
    return ticket
      ? this.followUpTargets[FOLLOW_UP_BY_STATUS[ticket.status](ticket.headBuild)](input)
      : Promise.resolve(null);
  }

  // A ticket that waits for a human with no red build, or was left in progress: the session
  // resumes it.
  private async resumedTicket({
    run: { followUpTicket },
    plannedTypeOf,
  }: ResolverTicketInput): Promise<TargetTicket | null> {
    return followUpTicket
      ? {
          source: 'resume',
          key: followUpTicket.key,
          status: followUpTicket.status,
          branch: followUpTicket.branch,
          type: await plannedTypeOf(followUpTicket.key),
        }
      : null;
  }

  // A pull request whose head commit has a red build, waiting for a human or not: the session fixes
  // the build (Resume).
  private fixedBuildTicket({ followUpTicket }: PlannableRun): TargetTicket | null {
    return followUpTicket
      ? {
          source: 'fix_build',
          key: followUpTicket.key,
          pullRequestId: followUpTicket.pullRequestId,
          builds: followUpTicket.failedBuilds,
          trackerSince: followUpTicket.trackerSince,
        }
      : null;
  }

  private reviewedTicket({ followUpTicket }: PlannableRun): TargetTicket | null {
    return followUpTicket
      ? {
          source: 'review',
          key: followUpTicket.key,
          pullRequestId: followUpTicket.pullRequestId,
          trackerSince: followUpTicket.trackerSince,
        }
      : null;
  }
}
