import type { ActorType, ActorView } from '@tillerly/contracts/actors/actors.types';
import type { SessionStopView } from '@tillerly/contracts/work/stops/stops.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// The human actions and the agents of Work's tests, typed by the contract. Imported by the tests only.
export interface HumanActionFields {
  id: string;
  message: string;
  projectId?: string;
  projectName?: string;
  actorType?: ActorType | null;
  slot?: number | null;
  ticketKey?: string | null;
  pullRequestId?: number | null;
  pullRequestUrl?: string | null;
  runId?: string | null;
  done?: boolean;
  createdAt?: string;
  // A resolver's session that stopped or failed (D159); none for any other item.
  stop?: SessionStopView | null;
}

// A human action of acme-loan-checkout-web, open unless said done; resolver 1's unless said otherwise.
export const humanAction = ({
  id,
  message,
  projectId = 'p-checkout',
  projectName = 'acme-loan-checkout-web',
  actorType = 'resolver',
  slot = 1,
  ticketKey = null,
  pullRequestId = null,
  pullRequestUrl = null,
  runId = null,
  done = false,
  createdAt = '2026-10-01T08:10:00.000Z',
  stop = null,
}: HumanActionFields): HumanActionView => ({
  id,
  projectId,
  projectName,
  codeHostRepo: 'acme/acme-loan-checkout-web',
  actorType,
  slot,
  ticketKey,
  pullRequestId,
  pullRequestUrl,
  runId,
  message,
  done,
  doneAt: done ? '2026-10-01T09:00:00.000Z' : null,
  createdAt,
  stop,
});

const ACTOR_NAME: Record<ActorType, string> = {
  resolver: 'Resolver',
  planner: 'Planner',
  publisher: 'Publisher',
  triage: 'Triage',
};

// An actor as GET /api/actors answers it, with the member's slots of it.
export const actorView = (type: ActorType, slots = 1): ActorView => ({
  id: `actor-${type}`,
  type,
  name: ACTOR_NAME[type],
  description: `The ${type}.`,
  instances: slots,
  slots,
});

// The member's agents: three resolvers, the planner, the publisher and the triage.
export const ACTORS: ActorView[] = [
  actorView('triage'),
  actorView('resolver', 3),
  actorView('planner'),
  actorView('publisher'),
];

// A resolver's session that stopped on PAY-7 with two questions, none answered yet (D159).
export const askedStop = (humanActionId: string): SessionStopView => ({
  humanActionId,
  open: true,
  tried: 'Implemented the CSV export; the totals need a currency the ticket does not say.',
  questions: [
    {
      id: 'q-currency',
      question: 'Which currency for the totals?',
      recommendation: "EUR, the account's",
      why: "The ticket's examples are in €",
      options: ["Each invoice's own currency"],
      answer: null,
      answeredAt: null,
    },
    {
      id: 'q-endpoint',
      question: 'Keep the old /export endpoint?',
      recommendation: 'Keep it, deprecated',
      why: 'Two integrations still call it',
      options: ['Remove it'],
      answer: null,
      answeredAt: null,
    },
  ],
  failureKind: null,
  fixPage: null,
  ticketId: 'ticket-pay-7',
});

// A resolver's session on PAY-8 that could not start its harness (D159).
export const failedStop = (humanActionId: string): SessionStopView => ({
  humanActionId,
  open: true,
  tried: null,
  questions: [],
  failureKind: 'harness_missing',
  fixPage: 'harness',
  ticketId: 'ticket-pay-8',
});
