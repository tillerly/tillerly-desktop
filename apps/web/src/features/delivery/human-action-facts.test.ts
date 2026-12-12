import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { humanAction } from '@/mocks/fixtures/delivery';
import { humanActionFactsOf } from './human-action-facts';

// The facts of a human action on Work's detail: on a ticket with its pull request, each linked
// where it lives; naming neither, only its project and when it was added.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-01T08:28:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the facts of a human action', () => {
  test('Given an item on a ticket with its pull request, when its facts are listed, then each is linked where it lives', () => {
    const review = humanAction({
      id: 'ha-review',
      message: 'Reply to the reviewer',
      ticketKey: 'PAYX-1423',
      pullRequestId: 318,
      pullRequestUrl: 'https://bitbucket.org/acme/web/pull-requests/318',
    });

    expect(humanActionFactsOf(review, 'https://acme.atlassian.net/browse/PAYX-1423')).toEqual([
      { label: 'facts.project', value: 'acme-loan-checkout-web', href: null, mono: false },
      {
        label: 'facts.ticket',
        value: 'PAYX-1423',
        href: 'https://acme.atlassian.net/browse/PAYX-1423',
        mono: true,
      },
      {
        label: 'facts.pullRequest',
        value: 'PR #318',
        href: 'https://bitbucket.org/acme/web/pull-requests/318',
        mono: true,
      },
      { label: 'facts.added', value: '18 minutes ago', href: null, mono: false },
    ]);
  });

  test('Given an item naming no ticket and no pull request, when its facts are listed, then only its project and when it was added', () => {
    const plain = humanAction({ id: 'ha-plain', message: 'Remove the link' });

    expect(humanActionFactsOf(plain, null).map((fact) => fact.label)).toEqual([
      'facts.project',
      'facts.added',
    ]);
  });
});
