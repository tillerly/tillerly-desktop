import { describe, expect, test } from 'vitest';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import type { TrackerSite } from '../../src/connectors/trackers/trackers.interface';
import { WaitingTicketsUtils } from '../../src/follow-up/utils/waiting-tickets.utils';
import type { WaitingTicket } from '../../src/work/work.interface';

// `WaitingTicketsUtils`: the tickets the answer listener reads, one group per credential — a member's, on
// one site of one tracker.

const JIRA = 'https://acme.atlassian.test';
const connection = (tracker: string, url: string): TrackerSite['tickets'] => ({
  connectorName: tracker,
  tracker,
  builtIn: true,
  url,
});

const waiting = (
  key: string,
  memberId: string,
  tickets: TrackerSite['tickets'],
): WaitingTicket => ({
  ticket: { key, owner: { tenantId: 't1', memberId } } as WaitingTicket['ticket'],
  trackerSite: { projectName: 'shop', tickets },
});

const keysOf = (tickets: WaitingTicket[]): string[][] =>
  new WaitingTicketsUtils(new SiteUrlUtils())
    .byCredential(tickets)
    .map((group) => group.map(({ ticket }) => ticket.key));

describe('WaitingTicketsUtils.byCredential', () => {
  test('Given the tickets of two members on one site, when grouped, then each member’s are apart, in the order their first one comes', () => {
    const jira = connection('jira', JIRA);

    expect(
      keysOf([waiting('A-1', 'm1', jira), waiting('A-2', 'm2', jira), waiting('A-3', 'm1', jira)]),
    ).toEqual([['A-1', 'A-3'], ['A-2']]);
  });

  test('Given one member’s tickets on two sites of a tracker and on another tracker, when grouped, then each site is apart, and one written with a slash or in another case is the same', () => {
    expect(
      keysOf([
        waiting('A-1', 'm1', connection('jira', JIRA)),
        waiting('B-1', 'm1', connection('jira', 'https://other.atlassian.test')),
        waiting('acme/shop#1', 'm1', connection('github', JIRA)),
        waiting('A-2', 'm1', connection('jira', 'https://Acme.atlassian.test/')),
      ]),
    ).toEqual([['A-1', 'A-2'], ['B-1'], ['acme/shop#1']]);
  });

  test('Given tickets of projects with no Tickets connector, when grouped, then they are with none that has one', () => {
    expect(
      keysOf([waiting('A-1', 'm1', null), waiting('A-2', 'm1', connection('jira', JIRA))]),
    ).toEqual([['A-1'], ['A-2']]);
  });
});
