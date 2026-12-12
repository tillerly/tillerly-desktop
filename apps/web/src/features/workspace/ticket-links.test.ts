import { describe, expect, test } from 'vitest';
import { ticketUrlIn } from './ticket-links';
import { projectView } from '@/mocks/fixtures/workspace';

// `ticketUrlIn`, where a ticket of a project links: on Jira, the page of a ticket the API answered
// for the site of its Tickets connector; no link for a project without its Tickets, or before the
// projects are read.
describe('ticketUrlIn', () => {
  test('Given a ticket of a project on Jira, when it is linked, then it is at the page of a ticket the API answered for the site of its Tickets connector', () => {
    expect(ticketUrlIn([projectView()], { projectId: 'project-checkout', key: 'PAYX-12' })).toBe(
      'https://acme.atlassian.net/browse/PAYX-12',
    );
  });

  test('Given a project without its tickets, or projects not read yet, when a ticket is linked, then there is no link', () => {
    const bare = projectView({ connectors: { tickets: null, documentation: null, logs: null } });
    expect(ticketUrlIn([bare], { projectId: 'project-checkout', key: 'X-1' })).toBeNull();
    expect(ticketUrlIn(undefined, { projectId: 'project-checkout', key: 'X-1' })).toBeNull();
  });
});
