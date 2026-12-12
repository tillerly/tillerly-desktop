import { describe, expect, test } from 'vitest';
import { optionsFor } from './connection-options';
import { ROLE_CONNECTORS } from '@/mocks/fixtures/workspace';

// `optionsFor`, the connectors a role of a project offers: for Tickets the sites of a tracker, each
// by its name and its site and whether it lacks its credential; for Documentation and Logs only
// what the code integrates for each, a custom server in neither.
describe('optionsFor', () => {
  test('Given the connectors, when the Tickets choice is drawn, then it lists the sites of a tracker, each by its name and its site, and whether it lacks its credential', () => {
    expect(optionsFor(ROLE_CONNECTORS, 'tickets')).toEqual([
      { id: 'connector-jira', label: 'Jira · acme.atlassian.net', needsCredential: true },
      {
        id: 'connector-jira-lending',
        label: 'Jira Lending · lending.atlassian.net',
        needsCredential: true,
      },
    ]);
  });

  test('Given the connectors, when the Documentation and Logs choices are drawn, then each lists only what the code integrates for it: a custom server is in neither', () => {
    expect(optionsFor(ROLE_CONNECTORS, 'documentation')).toEqual([
      { id: 'connector-atlassian', label: 'Atlassian', needsCredential: false },
    ]);
    expect(optionsFor(ROLE_CONNECTORS, 'logs')).toEqual([
      { id: 'connector-datadog', label: 'Datadog', needsCredential: false },
    ]);
  });
});
