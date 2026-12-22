import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import { connectorFactsOf, removeDescriptionOf, statusMessageOf } from './connector-facts';

// Proves the facts of a connector's detail: two rows when nothing is known, and a row each for
// the projects that use it, its last test, its account and its tools; the last check's words after
// when it ran; what Remove says is lost, the projects named.
describe('connectorFactsOf', () => {
  test('Given a connector no project uses, never tested, with no account nor tools, when its facts are read, then two rows say so', () => {
    expect(connectorFactsOf(connectorView({ usedBy: [], checkedAt: null }))).toEqual([
      { label: 'Used by', value: 'No project' },
      { label: 'Last test', value: 'Never' },
    ]);
  });

  test('Given a connector used, tested, with an account and tools, when its facts are read, then each is a row, the tools in mono', () => {
    const now = Date.parse('2026-11-14T12:00:00Z');
    const facts = connectorFactsOf(
      connectorView({
        usedBy: ['api', 'billing'],
        checkedAt: '2026-11-14T11:00:00Z',
        status: 'ok',
        serverName: 'Atlassian',
        credential: {
          id: 'cred',
          label: 'Jira token',
          username: 'ada@acme.test',
          hint: '••••',
          expiresAt: null,
          expiry: { state: 'none', daysLeft: null },
          status: 'ok',
          statusMessage: null,
          validatedAt: null,
          updatedAt: '2026-11-01T00:00:00Z',
        },
      }),
      now,
    );

    expect(facts.map((fact) => fact.label)).toEqual(['Used by', 'Last test', 'Account', 'Tools']);
    expect(facts[0]?.value).toBe('api and billing');
    expect(facts[1]?.value).toMatch(/· Connected$/);
    expect(facts[3]).toEqual({ label: 'Tools', value: 'mcp__Atlassian__…', mono: true });
  });
});

describe('statusMessageOf', () => {
  const now = Date.parse('2026-11-14T12:00:00Z');

  test.each([
    {
      check: 'made an hour ago',
      checkedAt: '2026-11-14T11:00:00Z',
      statusMessage: 'No enabled project on GitHub to read the workflow runs of yet',
      said: 'Tested 1 hour ago: No enabled project on GitHub to read the workflow runs of yet',
    },
    { check: 'never made', checkedAt: null, statusMessage: 'Not tested', said: 'Not tested' },
    {
      check: 'that said nothing',
      checkedAt: '2026-11-14T11:00:00Z',
      statusMessage: null,
      said: null,
    },
  ])(
    'Given a check $check, when its words are said, then "$said"',
    ({ checkedAt, statusMessage, said }) => {
      expect(statusMessageOf(connectorView({ checkedAt, statusMessage }), now)).toBe(said);
    },
  );
});

describe('removeDescriptionOf', () => {
  test.each([
    { usedBy: [], said: 'The agents that need it stop until you add a new one.' },
    {
      usedBy: ['api'],
      said: 'The agents that need it stop until you add a new one: api uses it.',
    },
    {
      usedBy: ['api', 'billing'],
      said: 'The agents that need it stop until you add a new one: api and billing use it.',
    },
  ])(
    'Given a connector used by $usedBy, when Remove asks, then it says "$said"',
    ({ usedBy, said }) => {
      expect(removeDescriptionOf({ usedBy })).toBe(said);
    },
  );
});
