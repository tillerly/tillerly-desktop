import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type {
  TrackerComment,
  TrackerCommentsHeard,
} from '../../src/connectors/trackers/trackers.interface';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import type { TicketTracker } from '../../src/connectors/trackers/ticket-tracker.port';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { VendorFailureUtils } from '../../src/connectors/utils/vendor-failure.utils';
import { AnswerListenerService } from '../../src/follow-up/answer-listener.service';
import { TicketAnswersUtils } from '../../src/follow-up/utils/ticket-answers.utils';
import { WaitingTicketsUtils } from '../../src/follow-up/utils/waiting-tickets.utils';
import { JiraError } from '../../src/providers/atlassian/tracker/jira.errors';
import { GitHubIssuesError } from '../../src/providers/github/tracker/github-issues.errors';
import { GitHubIssueKeyUtils } from '../../src/providers/github/tracker/utils/github-issue-key.utils';
import { GitLabIssueKeyUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-issue-key.utils';
import { GitLabProjectPathUtils } from '../../src/providers/gitlab/tracker/utils/gitlab-project-path.utils';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { TicketQueriesService } from '../../src/work/tickets/ticket-queries.service';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';

// The answer listener on a tracker that says whose comments are heard (D212): the comments new since
// the last session are what it is asked of, and only one it hears follows the ticket up. And a ticket left
// open under the key of the tracker its project was on before: passed over alone, the next listened to.
// And a credential that reads nothing: it ends the share of its member's tickets on that tracker alone.

const SESSION_ENDED = new Date('2026-11-10T10:00:00Z');
const comment = (id: string, created: string, fromIntegration = false): TrackerComment => ({
  id,
  created,
  fromIntegration,
  author: `author-${id}`,
});
const BEFORE = comment('1', '2026-11-10T09:00:00Z');
const NEW = comment('2', '2026-11-10T11:00:00Z');
const OF_A_BOT = comment('3', '2026-11-10T12:00:00Z', true);

const ticketOf = (key: string, memberId = 'm1') => ({
  key,
  owner: { tenantId: 't1', memberId },
  status: 'pr_open',
  waitingSince: null,
  updatedAt: SESSION_ENDED,
  sessions: [{ status: 'succeeded', queuedAt: SESSION_ENDED, finishedAt: SESSION_ENDED }],
});

interface Read {
  key: string;
  memberId: string;
  tracker: string;
}

// One tick over tickets whose pull request is open, read by this tracker: the ones followed up.
const tickOver = (
  keys: string[],
  tracker: Pick<TicketTracker, 'latestComments' | 'heardAmong'>,
): Promise<string[]> =>
  tickOverThose(
    keys.map((key) => ({ key, memberId: 'm1', tracker: 'github' })),
    tracker,
  );

// The same, over tickets of several members, on several trackers.
const tickOverThose = async (
  tickets: Read[],
  tracker: Pick<TicketTracker, 'latestComments' | 'heardAmong'>,
): Promise<string[]> => {
  const followed: string[] = [];
  const sessions = new TicketSessionsUtils();
  const listener = new AnswerListenerService(
    {
      tenantsWaitingForAnswers: () => Promise.resolve([{ tenantId: 't1' }]),
      waitingForAnswers: () =>
        Promise.resolve(
          tickets.map((each) => ({
            ticket: ticketOf(each.key, each.memberId),
            trackerSite: {
              projectName: 'shop',
              tickets: { tracker: each.tracker, url: `https://${each.tracker}.test` },
            },
          })),
        ),
    } as unknown as TicketQueriesService,
    { siteOf: () => ({ tracker, siteUrl: '' }) } as unknown as TicketTrackersService,
    {
      enqueueFollowUp: ({ key }: { key: string }) => {
        followed.push(key);
        return Promise.resolve({ slot: 1 });
      },
    } as unknown as RunQueueService,
    new TicketAnswersUtils(sessions),
    sessions,
    new VendorFailureUtils(new ErrorUtils()),
    new WaitingTicketsUtils(new SiteUrlUtils()),
    new ErrorUtils(),
  );
  await listener.listen();
  return followed;
};

// One tick over one ticket with these comments on its tracker: what the tracker was asked of, and the
// tickets followed up.
const tick = async (
  comments: TrackerComment[],
  heardAmong: (asked: TrackerCommentsHeard) => Promise<TrackerComment[]>,
) => {
  const asked: string[][] = [];
  const followed = await tickOver(['acme/shop#12'], {
    latestComments: () => Promise.resolve(comments),
    heardAmong: (_owner, query) => {
      asked.push(query.comments.map(({ id }) => id));
      return heardAmong(query);
    },
  });
  return { asked, followed };
};

describe('AnswerListenerService: whose comments follow a ticket up (D212)', () => {
  test('Given a comment written since the last session that the tracker hears, when it ticks, then it is asked of that comment alone, and the ticket is followed up', async () => {
    const heard = await tick([OF_A_BOT, NEW, BEFORE], ({ comments }) =>
      Promise.resolve(Array.from(comments)),
    );

    expect(heard).toEqual({ asked: [['2']], followed: ['acme/shop#12'] });
  });

  test('Given a comment the tracker does not hear, when it ticks, then the ticket is left', async () => {
    expect((await tick([NEW], () => Promise.resolve([]))).followed).toEqual([]);
  });

  test('Given no comment of a person since the last session, when it ticks, then the tracker is not asked whose are heard', async () => {
    const left = await tick([OF_A_BOT, BEFORE], ({ comments }) =>
      Promise.resolve(Array.from(comments)),
    );

    expect(left).toEqual({ asked: [], followed: [] });
  });

  test('Given a tracker that cannot say whose comments are heard, when it ticks, then the ticket is left for the next tick', async () => {
    const left = await tick([NEW], () => Promise.reject(new GitHubIssuesError('no', 403)));

    expect(left.followed).toEqual([]);
  });
});

// One tick over a ticket left open under a Jira key and, after it, one of the tracker its project moved
// to, each commented since its last session; the keys are read as that tracker's adapter reads them.
const tickAfterMove = (partsOf: (key: string) => object): Promise<string[]> =>
  tickOver(['PAYX-7', 'acme/shop#12'], {
    latestComments: async (_owner, { key }) => {
      await Promise.resolve(partsOf(key));
      return [NEW];
    },
    heardAmong: (_owner, { comments }) => Promise.resolve(Array.from(comments)),
  });

describe('AnswerListenerService: a ticket left open under a key of another tracker', () => {
  test('Given a project moved from Jira to GitHub with a Jira ticket still open, when it ticks, then that ticket alone is passed over, and the next is followed up', async () => {
    const keys = new GitHubIssueKeyUtils();

    expect(await tickAfterMove((key) => keys.partsOf(key))).toEqual(['acme/shop#12']);
  });

  test('Given a project moved from Jira to GitLab with a Jira ticket still open, when it ticks, then that ticket alone is passed over, and the next is followed up', async () => {
    const keys = new GitLabIssueKeyUtils(new GitLabProjectPathUtils());

    expect(await tickAfterMove((key) => keys.partsOf(key))).toEqual(['acme/shop#12']);
  });
});

// One tick over the tickets of two members and two trackers, the first member's Jira answering this: what
// was asked of the trackers, and the tickets followed up.
const tickWithout = async (failure: Error) => {
  const asked: string[] = [];
  const followed = await tickOverThose(
    [
      { key: 'PAYX-1', memberId: 'm1', tracker: 'jira' },
      { key: 'PAYX-2', memberId: 'm1', tracker: 'jira' },
      { key: 'PAYX-3', memberId: 'm2', tracker: 'jira' },
      { key: 'acme/shop#12', memberId: 'm1', tracker: 'github' },
    ],
    {
      latestComments: ({ memberId }, { key }) => {
        asked.push(key);
        return memberId === 'm1' && key.startsWith('PAYX')
          ? Promise.reject(failure)
          : Promise.resolve([NEW]);
      },
      heardAmong: (_owner, { comments }) => Promise.resolve(Array.from(comments)),
    },
  );
  return { asked, followed };
};

describe('AnswerListenerService: a credential that reads nothing', () => {
  test.each([
    ['missing', new JiraError('Jira has no credential')],
    ['refused', new JiraError('Jira refused the credential (401)', 401)],
  ])(
    'Given a member whose Jira credential is %s, when it ticks, then their other Jira tickets are not asked for, and another member’s on Jira and their own on GitHub are followed up',
    async (_state, failure) => {
      expect(await tickWithout(failure)).toEqual({
        asked: ['PAYX-1', 'PAYX-3', 'acme/shop#12'],
        followed: ['PAYX-3', 'acme/shop#12'],
      });
    },
  );

  test('Given a ticket a member’s credential alone may not read, when it ticks, then their next one on that tracker is asked for', async () => {
    expect((await tickWithout(new JiraError('Jira answered 404', 404))).asked).toEqual([
      'PAYX-1',
      'PAYX-2',
      'PAYX-3',
      'acme/shop#12',
    ]);
  });
});
