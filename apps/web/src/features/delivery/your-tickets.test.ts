import { describe, expect, test } from 'vitest';
import { builderTicket, steps } from '@/mocks/fixtures/builder';
import { ADA, BEA } from '@/mocks/fixtures/members';
import { yourTicketsOf } from './your-tickets';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

// Your tickets on Work: of the Builder's active tickets, the member's own, in the order of the
// Builder's groups, what needs them first.

const isAda = (owner: OwnerView): boolean => owner.id === ADA.id;

describe('Your tickets on Work', () => {
  test('Given the Builder’s active tickets, when Work lists them, then they are the member’s own, what needs them first', () => {
    const waiting = builderTicket({
      id: 'bt-waiting',
      currentStep: 'pull_request',
      steps: steps({ plan: 'done', publish: 'skipped', resolve: 'done', pull_request: 'waiting' }),
    });
    const needsYou = builderTicket({
      id: 'bt-needs-you',
      currentStep: 'plan',
      steps: steps({ plan: 'needs_you' }),
    });
    const colleagues = builderTicket({ id: 'bt-bea', owner: BEA });

    expect(
      yourTicketsOf([waiting, colleagues, needsYou], isAda).map((ticket) => ticket.id),
    ).toEqual(['bt-needs-you', 'bt-waiting']);
  });
});
