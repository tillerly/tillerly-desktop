import { describe, expect, test } from 'vitest';
import { permissionRequestView } from '@/mocks/fixtures/permission-requests';
import {
  allowingOf,
  answeredToastOf,
  putAsideWith,
  requestStateOf,
  sessionLineOf,
  shownOf,
} from './requests';

// Proves the rules of the Permission requests on the dashboard (D154): what the dialog shows once
// Later put one aside, a session's line, the answers offered, the toast after each answer, and a
// request's state on its session's page.
const NOW = Date.parse('2026-11-22T10:00:00Z');
const THREE_MINUTES_AGO = '2026-11-22T09:57:00Z';

const command = permissionRequestView({
  id: 'request-1',
  kind: 'command',
  target: 'gcloud auth print-access-token',
  askedAt: THREE_MINUTES_AGO,
});
const tool = permissionRequestView({
  id: 'request-2',
  kind: 'tool',
  target: 'mcp__claude_ai_Datadog__search_logs',
  ticketKeys: [],
  askedAt: THREE_MINUTES_AGO,
  alwaysOffered: false,
});

describe('What the dialog shows (D154)', () => {
  test('Given two requests waiting, when Later put the first aside, then only the second is shown, and a new one is shown beside it', () => {
    const putAside = putAsideWith(new Set(), [command.id]);
    const later = permissionRequestView({
      id: 'request-3',
      kind: 'destination',
      target: 'db:5432',
    });

    expect(shownOf([command, tool], putAside).map((request) => request.id)).toEqual(['request-2']);
    expect(shownOf([command, tool, later], putAsideWith(putAside, [tool.id]))).toEqual([later]);
  });

  test('Given a session with tickets and one without, when its line is written, then it says its slot, its tickets if any, and how long it waited', () => {
    expect(sessionLineOf(command, NOW)).toBe('Resolver 2 · ACME-412 · asked 3 minutes ago');
    expect(sessionLineOf(tool, NOW)).toBe('Resolver 2 · asked 3 minutes ago');
  });

  test('Given Always offered and not, when the answers are listed, then Always is there only when offered', () => {
    expect(allowingOf(command)).toEqual(['once', 'session', 'always']);
    expect(allowingOf(tool)).toEqual(['once', 'session']);
  });
});

describe('The toast after an answer', () => {
  test.each([
    ['command', 'once', 'Allowed once.', 'Confirm it on your machine, where Tillerly asks.'],
    [
      'command',
      'always',
      'Allowed always: the rule is in your Policy.',
      'Confirm it on your machine, where Tillerly asks.',
    ],
    ['command', 'deny', 'Denied for this session.', undefined],
    ['tool', 'session', 'Allowed for this session.', undefined],
    ['destination', 'once', 'Allowed once.', undefined],
  ] as const)(
    'Given a %s answered %s, then the toast says %s',
    (kind, answer, title, description) => {
      expect(answeredToastOf(kind, answer)).toEqual({ title, description });
    },
  );
});

describe('A request on its session’s page', () => {
  test.each([
    ['pending', null, 'run.states.pending', 'needs-you'],
    ['allowed', 'once', 'run.states.once', 'ok'],
    ['allowed', 'session', 'run.states.session', 'ok'],
    ['allowed', 'always', 'run.states.always', 'ok'],
    ['denied', 'deny', 'run.states.denied', 'neutral'],
    ['closed', null, 'run.states.closed', 'neutral'],
  ] as const)('Given a request %s (%s), then its badge reads %s', (status, answer, label, tone) => {
    const request = permissionRequestView(
      { id: 'request-1', kind: 'command', target: 'gcloud auth list' },
      { status, answer },
    );
    expect(requestStateOf(request)).toEqual({ label, tone });
  });
});
