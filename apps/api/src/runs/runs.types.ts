import type { z } from 'zod';
import type { DomainEventName } from '../domain-events/domain-events.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { PlanTicketType } from '../plans/plans.types';
import type {
  FailedBuild,
  RunFinishedEvent,
  RunnerArrival,
  RunStartedEvent,
} from './runs.interface';
import type {
  runBlockedCodeSchema,
  runTriggerSchema,
  targetSourceSchema,
  queuedRunViewSchema,
  planActiveRunSchema,
} from './runs.validators';

// The events of a run's life, in the outbox.
export type RunEventName = Extract<DomainEventName, 'RunQueued' | 'RunStarted' | 'RunFinished'>;

export type RunTrigger = z.infer<typeof runTriggerSchema>;

export type RunBlockedCode = z.infer<typeof runBlockedCodeSchema>;

// The ticket a resolver session is for: a ticket of a plan (a Builder ticket's included), to
// implement; a ticket whose pull request is open, to answer its review — new comments on the pull
// request or on its tracker (since trackerSince, D82), or the member asked — or fix its red
// build; or a ticket it left waiting for a human, to resume once the human answered. The resolvers never search
// Jira for work themselves.
export type TargetTicket =
  | {
      source: 'plan';
      key: string;
      position: number;
      type: PlanTicketType;
      planTitle: string;
      // The existing branch chosen at Start (D136); null for a new one.
      branch: string | null;
    }
  | { source: 'review'; key: string; pullRequestId: number | null; trackerSince: Date | null }
  | {
      source: 'fix_build';
      key: string;
      pullRequestId: number | null;
      builds: FailedBuild[];
      trackerSince: Date | null;
    }
  | { source: 'resume'; key: string; status: string; branch: string | null; type: PlanTicketType };

// Where a resolver session's ticket comes from: the source of each kind of TargetTicket.
export type TargetSource = z.infer<typeof targetSourceSchema>;

// What a run's start wrote: the run moved to running, or nothing when it was no longer queued
// (cancelled meanwhile), no longer the member's it was prepared for (reassigned meanwhile), or its
// person's sessions were paused meanwhile (D204).
export type RunStartWrite = 'started' | 'not_queued';

// What a run's finish wrote: its outcome, or nothing when it was no longer running (cancelled
// meanwhile, which announced its own RunFinished).
export type RunFinishWrite = 'recorded' | 'not_running';

export type RunStartedListener = (event: RunStartedEvent) => Promise<void>;

export type RunFinishedListener = (event: RunFinishedEvent) => Promise<void>;

// What the dispatch side does when a Runner connects: the Runner hears nothing more until it is done.
export type RunnerConnectListener = (arrival: RunnerArrival) => Promise<void>;

// What the dispatch side does when a person's Runner changes where it is — paired, revoked, its
// stream gone —: why the runs of each member of theirs wait is read again (D150).
export type RunnerChangeListener = (owner: OwnerRef) => void;

export type QueuedRunView = z.infer<typeof queuedRunViewSchema>;

export type PlanActiveRun = z.infer<typeof planActiveRunSchema>;
