import { DAY_MS, HOUR_MS } from '@tillerly/contracts/common/common.constants';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import type { TicketView } from '@tillerly/contracts/work/work.types';
import type { TimeUtils } from '../common/utils/time.utils';
import type { PlansBuilders } from '../plans/plans.builders';
import { ACME_IDS, ACME_TICKETS } from '../world/world.constants';
import type { TenantSeed } from '../world/world.interface';
import {
  BRANCH_PREFIX,
  BUG_PULL_REQUEST,
  WORK_FIGURES,
  WORK_IDS,
  WORK_WORDS,
} from './work.constants';
import type { WorkState } from './work.interface';

// Work's example, the Acme organization's: the resolvers' ticket of ACME-102 in progress, the bug
// ACME-103 waiting for a human after its resolver stopped with a question, and the triage's bug to
// groom. A person's own tenant starts with none. Every field written.
export class WorkBuilders {
  private readonly seeds: Record<TenantKind, (seed: TenantSeed) => WorkState> = {
    organization: (seed) => this.acmeWork(seed.startedAt),
    personal: () => ({ tickets: [], humanActions: [] }),
  };

  constructor(
    private readonly plans: PlansBuilders,
    private readonly time: TimeUtils,
  ) {}

  stateOf(seed: TenantSeed): WorkState {
    return this.seeds[seed.tenant.kind](seed);
  }

  private acmeWork(startedAt: Date): WorkState {
    const ago = (ms: number): string => this.time.isoBefore(startedAt, ms);
    return {
      tickets: [this.ledgerTicket(ago), this.bugTicket(ago)],
      humanActions: [this.bugAction(ago), this.triageAction(ago)],
    };
  }

  private ledgerTicket(ago: (ms: number) => string): TicketView {
    const project = this.plans.projectOf(ACME_IDS.ledger);
    return {
      id: WORK_IDS.ledgerTicket,
      projectId: ACME_IDS.ledger,
      projectName: project.name,
      codeHostRepo: project.codeHostRepo,
      key: ACME_TICKETS.ledger,
      summary: WORK_WORDS.ledgerSummary,
      planId: null,
      slot: 1,
      branch: `${BRANCH_PREFIX}${ACME_TICKETS.ledger}`,
      pullRequestId: null,
      pullRequestUrl: null,
      status: 'in_progress',
      lastCommentSeen: null,
      notes: WORK_WORDS.ledgerNotes,
      createdAt: ago(2 * HOUR_MS),
      updatedAt: ago(HOUR_MS),
      runs: WORK_FIGURES.ledger.runs,
      costUsd: WORK_FIGURES.ledger.costUsd,
      durationMs: WORK_FIGURES.ledger.durationMs,
      openHumanActions: 0,
      followUpRun: null,
      resumeAs: null,
    };
  }

  private bugTicket(ago: (ms: number) => string): TicketView {
    const project = this.plans.projectOf(ACME_IDS.storefront);
    return {
      id: WORK_IDS.bugTicket,
      projectId: ACME_IDS.storefront,
      projectName: project.name,
      codeHostRepo: project.codeHostRepo,
      key: ACME_TICKETS.bug,
      summary: WORK_WORDS.bugSummary,
      planId: null,
      slot: 2,
      branch: `${BRANCH_PREFIX}${ACME_TICKETS.bug}`,
      pullRequestId: BUG_PULL_REQUEST.id,
      pullRequestUrl: BUG_PULL_REQUEST.url,
      status: 'needs_human',
      lastCommentSeen: null,
      notes: null,
      createdAt: ago(DAY_MS),
      updatedAt: ago(3 * HOUR_MS),
      runs: WORK_FIGURES.bug.runs,
      costUsd: WORK_FIGURES.bug.costUsd,
      durationMs: WORK_FIGURES.bug.durationMs,
      openHumanActions: 1,
      followUpRun: null,
      resumeAs: 'resume',
    };
  }

  // The resolver of ACME-103 stopped and asks one question (D159).
  private bugAction(ago: (ms: number) => string): HumanActionView {
    const project = this.plans.projectOf(ACME_IDS.storefront);
    return {
      id: WORK_IDS.bugAction,
      projectId: ACME_IDS.storefront,
      projectName: project.name,
      codeHostRepo: project.codeHostRepo,
      actorType: 'resolver',
      slot: 2,
      ticketKey: ACME_TICKETS.bug,
      pullRequestId: BUG_PULL_REQUEST.id,
      pullRequestUrl: BUG_PULL_REQUEST.url,
      runId: ACME_IDS.resolverFailed,
      message: WORK_WORDS.bugMessage,
      done: false,
      doneAt: null,
      createdAt: ago(3 * HOUR_MS),
      stop: {
        humanActionId: WORK_IDS.bugAction,
        tried: WORK_WORDS.bugTried,
        questions: [
          {
            id: WORK_IDS.bugQuestion,
            question: WORK_WORDS.bugQuestion,
            recommendation: WORK_WORDS.bugRecommendation,
            why: WORK_WORDS.bugWhy,
            options: Array.from(WORK_WORDS.bugOptions),
            answer: null,
            answeredAt: null,
          },
        ],
        failureKind: null,
        fixPage: null,
        ticketId: WORK_IDS.bugTicket,
      },
    };
  }

  // The triage filed the bug and asks a human to groom it.
  private triageAction(ago: (ms: number) => string): HumanActionView {
    const project = this.plans.projectOf(ACME_IDS.storefront);
    return {
      id: WORK_IDS.triageAction,
      projectId: ACME_IDS.storefront,
      projectName: project.name,
      codeHostRepo: project.codeHostRepo,
      actorType: 'triage',
      slot: 1,
      ticketKey: ACME_TICKETS.bug,
      pullRequestId: null,
      pullRequestUrl: null,
      runId: ACME_IDS.triageEnded,
      message: WORK_WORDS.triageMessage,
      done: false,
      doneAt: null,
      createdAt: ago(DAY_MS),
      stop: null,
    };
  }
}
