import { describe, expect, test } from 'vitest';
import { alertKeyOf, leadsElsewhere, urgentAlertsOf } from './alert-rules';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

// What the alert banner shows: only the errors and the warnings, in their order, and two alerts
// with one title told apart by their message.

const EXPIRED: Alert = {
  level: 'error',
  title: 'Jira credential expired',
  message: 'It expired on 28 Sept 2026: create a new token and save it here',
  link: '/connectors',
  action: null,
};

const LIMIT: Alert = {
  level: 'warning',
  title: 'Claude Code: weekly limit at 92%',
  message: 'At 100% the sessions of the agents fail until it resets Mon 6 Oct, 09:00',
  link: '/harness',
  action: null,
};

const WAITING: Alert = {
  level: 'info',
  title: '2 items need you',
  message: 'Pull requests to open, comments to answer, decisions to take',
  link: '/work',
  action: null,
};

describe('urgentAlertsOf', () => {
  test('Given an error, a warning and an information, when the other pages ask, then only the error and the warning are left, in their order', () => {
    expect(urgentAlertsOf([EXPIRED, WAITING, LIMIT])).toEqual([EXPIRED, LIMIT]);
  });
});

describe('alertKeyOf', () => {
  test('Given two alerts with the same title, when they are listed, then their messages tell them apart', () => {
    const other: Alert = {
      level: LIMIT.level,
      title: LIMIT.title,
      message: 'At 100% the sessions of the agents fail until it resets Thu 2 Oct, 14:00',
      link: LIMIT.link,
      action: LIMIT.action,
    };

    expect(alertKeyOf(LIMIT)).not.toBe(alertKeyOf(other));
  });
});

describe('leadsElsewhere', () => {
  test('Given an alert of a connector, when its Fix it is asked, then it leads there from another page or another connector, and nowhere on that connector’s own panel, in any tenant', () => {
    const link = '/settings/connectors/conn-github';

    expect([
      leadsElsewhere(link, '/t/tenant-1/work'),
      leadsElsewhere(link, '/t/tenant-1/settings/connectors/conn-jira'),
      leadsElsewhere(link, '/t/tenant-1/settings/connectors/conn-github'),
      leadsElsewhere(link, '/settings/connectors/conn-github'),
    ]).toEqual([true, true, false, false]);
  });
});
