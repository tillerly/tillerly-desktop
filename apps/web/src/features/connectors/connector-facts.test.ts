import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import { connectorFactsOf } from './connector-facts';

// Proves the facts of a connector's detail: two rows when nothing is known, and a row each for
// the projects that use it, its last test, its account and its tools.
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
