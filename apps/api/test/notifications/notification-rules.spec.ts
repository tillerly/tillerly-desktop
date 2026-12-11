import { describe, expect, test } from 'vitest';
import { NOTIFICATION_TITLE_MAX } from '@tillerly/runner/protocol/notifications/notifications.constants';
import type { StoredDomainEvent } from '../../src/domain-events/domain-events.interface';
import { NOTIFICATION_FRESH_MS } from '../../src/notifications/notifications.constants';
import { NotificationMutesUtils } from '../../src/notifications/utils/notification-mutes.utils';
import { NotificationTitleUtils } from '../../src/notifications/utils/notification-title.utils';
import { ToldEventsUtils } from '../../src/notifications/utils/told-events.utils';
import type { HumanActionView } from '../../src/work/human-actions/human-actions.types';
import type { SessionStopView } from '../../src/work/stops/stops.types';

// Which events of the outbox are told (live only), the title of a human action's notification, and
// what the member's mutes let through and count (D161).
const NOW = new Date('2026-11-21T12:00:00.000Z');

const storedAt = (id: number, msAgo: number): StoredDomainEvent => ({
  id,
  tenantId: 'org-1',
  subjectKey: 'ACME-1',
  createdAt: new Date(NOW.getTime() - msAgo),
  event: { name: 'HumanActionOpened', payload: { humanActionId: 'ha-1', memberId: 'm-1' } },
});

const actionOf = (message: string, stop: SessionStopView | null): HumanActionView => ({
  id: 'ha-1',
  projectId: 'p-1',
  projectName: 'service',
  codeHostRepo: null,
  actorType: 'resolver',
  slot: 1,
  ticketKey: 'ACME-1',
  pullRequestId: null,
  pullRequestUrl: null,
  runId: null,
  message,
  done: false,
  doneAt: null,
  createdAt: NOW.toISOString(),
  stop,
});

const stopAsking = (question: string): SessionStopView => ({
  humanActionId: 'ha-1',
  tried: 'Tried',
  questions: [
    {
      id: 'q-1',
      question,
      recommendation: 'Yes',
      why: 'Because',
      options: [],
      answer: null,
      answeredAt: null,
    },
  ],
  failureKind: null,
  fixPage: null,
  ticketId: null,
});

describe('ToldEventsUtils', () => {
  test('Given a recent event, when it is delivered twice, then it is told the first time only', () => {
    const told = new ToldEventsUtils();

    expect(told.firstTime(storedAt(1, 1_000), NOW)).toBe(true);
    expect(told.firstTime(storedAt(1, 1_000), NOW)).toBe(false);
    expect(told.firstTime(storedAt(2, 1_000), NOW)).toBe(true);
  });

  test('Given an event older than the freshness, when it is delivered — after a restart, or again after a failure —, then it is not told', () => {
    const told = new ToldEventsUtils();

    expect(told.firstTime(storedAt(3, NOTIFICATION_FRESH_MS + 1), NOW)).toBe(false);
    expect(told.firstTime(storedAt(4, NOTIFICATION_FRESH_MS), NOW)).toBe(true);
  });
});

describe('NotificationTitleUtils', () => {
  const titles = new NotificationTitleUtils();

  test('Given a human action, then its title is the first line of what it asks', () => {
    expect(titles.ofHumanAction(actionOf('Rotate the token\nIt expires tomorrow.', null))).toBe(
      'Rotate the token',
    );
  });

  test('Given a session that stopped with its questions (D159), then its title is the first question', () => {
    expect(
      titles.ofHumanAction(
        actionOf('Which currency?', stopAsking('Which currency for the totals?')),
      ),
    ).toBe('Which currency for the totals?');
  });

  test('Given words longer than the protocol’s bound, then they are cut to it, the marker counted', () => {
    const title = titles.ofHumanAction(actionOf('x'.repeat(NOTIFICATION_TITLE_MAX + 50), null));

    expect(title).toHaveLength(NOTIFICATION_TITLE_MAX);
    expect(title?.endsWith('…')).toBe(true);
  });

  test('Given a human action that says nothing on its first line, then it has no title', () => {
    expect(titles.ofHumanAction(actionOf('   \nThe rest', null))).toBeNull();
  });
});

describe('NotificationMutesUtils (D161)', () => {
  const mutes = new NotificationMutesUtils();

  test('Given a kind muted, then it is not told; one not muted, a Permission request and the summary are', () => {
    const muted = { muted: ['build_failed' as const] };

    expect(mutes.shown(muted, 'build_failed')).toBe(false);
    expect(mutes.shown(muted, 'human_action')).toBe(true);
    expect(mutes.shown(muted, 'permission_request')).toBe(true);
    expect(mutes.shown(muted, 'waiting')).toBe(true);
  });

  test('Given open human actions and Permission requests waiting, then the summary counts both — the human actions only while they are not muted, the requests always', () => {
    expect(mutes.waitingOf({ mutes: { muted: [] }, openActions: 3, pendingRequests: 2 })).toBe(5);
    expect(
      mutes.waitingOf({ mutes: { muted: ['human_action'] }, openActions: 3, pendingRequests: 2 }),
    ).toBe(2);
    expect(
      mutes.waitingOf({ mutes: { muted: ['human_action'] }, openActions: 3, pendingRequests: 0 }),
    ).toBe(0);
  });
});
