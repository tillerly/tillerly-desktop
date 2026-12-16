import { describe, expect, test } from 'vitest';
import { alertKeyOf, urgentAlertsOf } from './alert-rules';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

// What the alert banner shows: only the errors and the warnings, in their order, and two alerts
// with one title told apart by their message.

const EXPIRED: Alert = {
  level: 'error',
  title: 'Jira credential expired',
  message: 'It expired on 2026-09-28: create a new token and save it here',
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
      ...LIMIT,
      message: 'At 100% the sessions of the agents fail until it resets Thu 2 Oct, 14:00',
    };

    expect(alertKeyOf(LIMIT)).not.toBe(alertKeyOf(other));
  });
});
