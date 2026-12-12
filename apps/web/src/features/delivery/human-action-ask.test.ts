import { describe, expect, test } from 'vitest';
import { humanAction } from '@/mocks/fixtures/delivery';
import { askerOf, bodyOf, primaryActionOf, titleOf } from './human-action-ask';

// What a human action asks on Work: its first line the title and the rest the ask; its one primary
// action by what it holds — **Open PR** for an item naming its pull request, **Start Workflow** for
// an open bug the triage filed, else **Copy the message** —; and who asks, a resolver by its slot,
// the service as Dashboard.

const REPLY = humanAction({
  id: 'ha-reply',
  message: 'Reply to the reviewer\nComment #9925 asks to round the last instalment down.\n',
  ticketKey: 'PAYX-1423',
});

describe('what a human action asks', () => {
  test('Given a message of several lines, when Work shows it, then its first line is the title and the rest the ask', () => {
    expect(titleOf(REPLY)).toBe('Reply to the reviewer');
    expect(bodyOf(REPLY)).toBe('Comment #9925 asks to round the last instalment down.');
  });

  test('Given a message of one line, when Work shows it, then it is the title and the ask is empty', () => {
    const single = humanAction({ id: 'ha-one', message: 'Open the pull request' });

    expect(titleOf(single)).toBe('Open the pull request');
    expect(bodyOf(single)).toBe('');
  });

  test('Given an item naming its pull request, when its action is derived, then it is Open PR, whoever asks', () => {
    const triage = humanAction({
      id: 'ha-pr',
      message: 'Look at the pull request',
      actorType: 'triage',
      ticketKey: 'PAYX-1460',
      pullRequestId: 318,
      pullRequestUrl: 'https://bitbucket.org/acme/web/pull-requests/318',
    });

    expect(primaryActionOf(triage)).toBe('openPullRequest');
  });

  test('Given a bug the triage filed, when its action is derived, then it is Start Workflow while open, the message once done', () => {
    const groom = humanAction({
      id: 'ha-groom',
      message: 'Groom and start this bug',
      actorType: 'triage',
      ticketKey: 'PAYX-1460',
    });
    const groomed = humanAction({
      id: 'ha-groomed',
      message: 'Groom and start this bug',
      actorType: 'triage',
      ticketKey: 'PAYX-1460',
      done: true,
    });

    expect(primaryActionOf(groom)).toBe('startWorkflow');
    expect(primaryActionOf(groomed)).toBe('copyMessage');
  });

  test('Given a resolver’s question with no pull request, when its action is derived, then it is Copy the message', () => {
    expect(primaryActionOf(REPLY)).toBe('copyMessage');
  });

  test('Given who added each item, when the asker is named, then a resolver is named by its slot, the service by Dashboard', () => {
    expect(askerOf({ actorType: 'resolver', slot: 2 })).toEqual({ label: 'resolver', slot: 2 });
    expect(askerOf({ actorType: 'triage', slot: 1 })).toEqual({ label: 'author.triage', slot: 1 });
    expect(askerOf({ actorType: null, slot: null })).toEqual({
      label: 'author.dashboard',
      slot: 1,
    });
  });
});
