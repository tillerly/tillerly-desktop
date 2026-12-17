import { expect, test } from './support/answers';
import { seedBuilderTicket } from './support/builder';
import { queuedFollowUpOf } from './support/runs';
import { fakeVendors, signIn, StackApi } from './support/stack-api';
import { seedStoppedSession } from './support/session-stops';
import { pullRequestOf, reviewCursorOf, seedTicket } from './support/tickets';
// One tick of the pull request watch — its pull request sync and its review listener, on one read of
// the open pull requests of each code host (D192), two minutes from the API's start (D108) —, each
// ticket with its Builder ticket, the project's Tickets on the jira connector: on
// Bitbucket a merged pull request closes its ticket, one waiting for its member's answer too, its
// question gone with it (D210), a pushed branch's opened one moves it to PR
// open, and so does an open one created before its ticket's claim (D136), a reviewer's comment
// queues its review session — prepared until it waits for a Runner, the tracker's guide read from
// its provider's `prompts/` —, and a comment already handled under a bare id is not reviewed again;
// on GitHub a merged pull request and a reviewer's comment; on GitLab a merge request merged by
// fast-forward and a reviewer's note, GitLab's own note starting none — the watch reading the
// member's open pull requests on each of the three code hosts once a tick. Read on Work's Your tickets, the row's menu, the Builder's
// Done list and in the database (the pull request adopted, the review sessions queued).
//
// On a repository anyone sees (D212), another tick, and one of the answer listener's: a stranger's pull
// request from a fork, whose branch has a pushed ticket's name, is not taken for it; a stranger's
// comment on a ticket's pull request or on its issue starts no session, and one of who may write in
// the repository does. Its project was on Jira before, with a ticket still open there: GitHub cannot read
// that one's key, and the tickets after it are listened to all the same. So are they after a ticket of
// another project of the member's on Jira and Bitbucket, whose connectors have no credential: neither the
// tracker nor the code host that cannot be read stops the others.
//
// The fakes answer in their vendors' words (`MERGED`, `OPEN`; GitLab's `merged`, `opened`); the
// page shows the domain's.

const REPOSITORY = 'acme/service-07';
// A repository of the fake GitHub, read in the same tick as Bitbucket's.
const ON_GITHUB = 'acme/ledger';
// A project of the fake GitLab, in a group of a group, read in that tick too.
const ON_GITLAB = 'acme/platform/refunds';

// The repository of the fake GitHub anyone sees, and its issues that are the tickets of that test, none
// with the number of a pull request of it.
const IN_PUBLIC = 'acme/bazaar';
const FORKED = 11;
const STRANGER = 12;
const MAINTAINED = 13;
const ASKED_BY_STRANGER = 14;
const ASKED_BY_MAINTAINER = 15;
// The ticket left open from when that project's tickets were on Jira. Its key comes before theirs in the
// alphabet, so that the answer listener reads it first: PostgreSQL gives an organization's tickets in the
// order of the index on their keys, and one read last would stop nothing.
const LEFT_ON_JIRA = 'ABC-7';
// The ticket whose tracker and code host have no credential, read before that one for the same reason.
const UNREADABLE = 'AAA-9';

// The loops tick every two minutes from the API's start: one tick, and room for the page's refresh.
const ONE_TICK_MS = 3 * 60_000;

// Shorter than the time between two ticks: two reads this close are two of one tick.
const WITHIN_A_TICK_MS = 60_000;

// This spec's repositories, on the three code hosts.
const OURS = [REPOSITORY, ON_GITHUB, ON_GITLAB];

// The ticket's Builder ticket: what a resolver claims is one, started or planned. At its pull
// request, which waits for the member while only pushed, and for its reviewers once open.
const inTheBuilder = (projectId: string, key: string, pullRequest: 'needs_you' | 'waiting') =>
  seedBuilderTicket({
    key,
    summary: `The work of ${key}`,
    projectId,
    status: 'active',
    planId: null,
    steps: {
      plan: { state: 'done', detail: {} },
      publish: { state: 'skipped', detail: {} },
      resolve: { state: 'done', detail: {} },
      pull_request: { state: pullRequest, detail: {} },
    },
  });

// The pull request watch — its sync and its review listener — seen through one tick on tickets a
// resolver would have claimed. All of them are set up before the first tick, so that the test waits
// for one, not four. The code host answers in its own words (MERGED, OPEN; merged, opened); the
// dashboard shows the domain's.
test.describe('Work: the pull requests followed (D108) and their review comments, on Bitbucket, GitHub and GitLab', () => {
  // The credentials a test removes: the specs after this one read the same organization.
  test.afterEach(async ({ page }) => {
    const api = new StackApi(page);
    await api.connectJira();
    await api.connectBitbucket();
  });

  test('Given a merged pull request, a pushed branch whose pull request was opened, one whose open pull request predates its claim, a reviewer’s comment and one already handled before the cursors were opaque, on Bitbucket, a merged one and a reviewer’s comment on GitHub, and a merge request merged by fast-forward and a reviewer’s note beside one GitLab wrote itself on GitLab, when the pull request watch ticks, then the tickets are merged, open, under review — its session prepared until it waits for a Runner —, the handled one is not reviewed again, and each code host’s open pull requests are read once a tick', async ({
    page,
  }) => {
    test.setTimeout(ONE_TICK_MS + 60_000);
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectGitHub();
    await api.connectGitLab();
    const [project] = await api.importRepositories([REPOSITORY]);
    const [onGitHub] = await api.importRepositories([ON_GITHUB], 'github');
    const [onGitLab] = await api.importRepositories([ON_GITLAB], 'gitlab');
    // The review listener reads the tickets of enabled projects only; a resolver's session needs the
    // project's tickets on a tracker.
    for (const each of [project, onGitHub, onGitLab]) {
      await api.write('PATCH', `/projects/${each.id}`, { enabled: true });
      await api.ticketsOnJira(each.id, 'E2E');
    }
    const now = new Date().toISOString();

    // On GitHub, in its own words (MERGED, OPEN): a merged pull request, and a reviewer's comment on
    // an open one. The watch reads each of the member's code hosts in its tick.
    await seedTicket({
      key: 'E2E-GH-MERGED',
      projectId: onGitHub.id,
      status: 'pr_open',
      branch: 'fix/ledger-1',
      pullRequestId: 1,
    });
    await inTheBuilder(onGitHub.id, 'E2E-GH-MERGED', 'waiting');
    await fakeVendors.putPullRequest(
      {
        repo: ON_GITHUB,
        id: 1,
        title: 'Merged on GitHub',
        branch: 'fix/ledger-1',
        state: 'MERGED',
        createdOn: now,
        headCommit: 'eee5555',
      },
      'github',
    );
    await seedTicket({
      key: 'E2E-GH-REVIEWED',
      projectId: onGitHub.id,
      status: 'pr_open',
      branch: 'fix/ledger-2',
      pullRequestId: 2,
    });
    await inTheBuilder(onGitHub.id, 'E2E-GH-REVIEWED', 'waiting');
    await fakeVendors.putPullRequest(
      {
        repo: ON_GITHUB,
        id: 2,
        title: 'Reviewed on GitHub',
        branch: 'fix/ledger-2',
        state: 'OPEN',
        createdOn: now,
        headCommit: 'fff6666',
      },
      'github',
    );
    await fakeVendors.addComment(
      {
        repo: ON_GITHUB,
        pullRequestId: 2,
        id: 201,
        content: 'Please add a test',
        author: 'a-reviewer',
        createdOn: now,
      },
      'github',
    );

    // On GitLab, in its own words (merged, opened): a merge request merged by fast-forward, and a
    // reviewer's note on an open one — every merge request of the fake has a note GitLab wrote itself
    // too ("added 1 commit"), which starts no review.
    await seedTicket({
      key: 'E2E-GL-MERGED',
      projectId: onGitLab.id,
      status: 'pr_open',
      branch: 'fix/refunds-1',
      pullRequestId: 1,
    });
    await inTheBuilder(onGitLab.id, 'E2E-GL-MERGED', 'waiting');
    await fakeVendors.putPullRequest(
      {
        repo: ON_GITLAB,
        id: 1,
        title: 'Merged on GitLab',
        branch: 'fix/refunds-1',
        state: 'merged',
        createdOn: now,
        headCommit: 'abc7777',
      },
      'gitlab',
    );
    await seedTicket({
      key: 'E2E-GL-REVIEWED',
      projectId: onGitLab.id,
      status: 'pr_open',
      branch: 'fix/refunds-2',
      pullRequestId: 2,
    });
    await inTheBuilder(onGitLab.id, 'E2E-GL-REVIEWED', 'waiting');
    await fakeVendors.putPullRequest(
      {
        repo: ON_GITLAB,
        id: 2,
        title: 'Reviewed on GitLab',
        branch: 'fix/refunds-2',
        state: 'opened',
        createdOn: now,
        headCommit: 'abc8888',
      },
      'gitlab',
    );
    await fakeVendors.addComment(
      {
        repo: ON_GITLAB,
        pullRequestId: 2,
        id: 301,
        content: 'Please cover the refund of a fee',
        author: 'a-reviewer',
        createdOn: now,
      },
      'gitlab',
    );
    // An open merge request with no note but GitLab's own: no review is started for it.
    await seedTicket({
      key: 'E2E-GL-QUIET',
      projectId: onGitLab.id,
      status: 'pr_open',
      branch: 'fix/refunds-3',
      pullRequestId: 3,
    });
    await inTheBuilder(onGitLab.id, 'E2E-GL-QUIET', 'waiting');
    await fakeVendors.putPullRequest(
      {
        repo: ON_GITLAB,
        id: 3,
        title: 'Quiet on GitLab',
        branch: 'fix/refunds-3',
        state: 'opened',
        createdOn: now,
        headCommit: 'abc9999',
      },
      'gitlab',
    );

    await seedTicket({
      key: 'E2E-MERGED',
      projectId: project.id,
      status: 'pr_open',
      branch: 'fix/E2E-MERGED',
      pullRequestId: 1,
    });
    await inTheBuilder(project.id, 'E2E-MERGED', 'waiting');
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 1,
      title: 'Merged',
      branch: 'fix/E2E-MERGED',
      state: 'MERGED',
      createdOn: now,
      headCommit: 'aaa1111',
    });
    // A ticket whose resolver stopped on a question while its pull request was open: merged meanwhile.
    await seedStoppedSession({
      projectId: project.id,
      ticketKey: 'E2E-ASKED',
      pullRequestId: 6,
      tried: 'Read the review; it asks for a name the code does not have.',
      questions: [
        {
          question: 'Which name for the new field?',
          recommendation: 'dueOn',
          why: 'The other dates of the module end so',
          options: ['dueDate'],
        },
      ],
    });
    await inTheBuilder(project.id, 'E2E-ASKED', 'waiting');
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 6,
      title: 'Merged while it asked',
      branch: 'feat/E2E-ASKED',
      state: 'MERGED',
      createdOn: now,
      headCommit: 'fff6060',
    });
    await seedTicket({
      key: 'E2E-OPENED',
      projectId: project.id,
      status: 'pushed',
      branch: 'fix/E2E-OPENED',
      pullRequestId: null,
    });
    await inTheBuilder(project.id, 'E2E-OPENED', 'needs_you');
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 2,
      title: 'Opened',
      branch: 'fix/E2E-OPENED',
      state: 'OPEN',
      createdOn: now,
      headCommit: 'bbb2222',
    });
    // A ticket started on an existing branch whose pull request was opened before its claim (D136):
    // that open pull request is its own.
    await seedTicket({
      key: 'E2E-ADOPTED',
      projectId: project.id,
      status: 'pushed',
      branch: 'E2E-ADOPTED-spike',
      pullRequestId: null,
    });
    await inTheBuilder(project.id, 'E2E-ADOPTED', 'needs_you');
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 5,
      title: 'Opened before the claim',
      branch: 'E2E-ADOPTED-spike',
      state: 'OPEN',
      createdOn: new Date(Date.now() - 2 * 24 * 60 * 60_000).toISOString(),
      headCommit: 'eee5050',
    });
    await seedTicket({
      key: 'E2E-REVIEWED',
      projectId: project.id,
      status: 'pr_open',
      branch: 'fix/E2E-REVIEWED',
      pullRequestId: 3,
    });
    await inTheBuilder(project.id, 'E2E-REVIEWED', 'waiting');
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 3,
      title: 'Reviewed',
      branch: 'fix/E2E-REVIEWED',
      state: 'OPEN',
      createdOn: now,
      headCommit: 'ccc3333',
    });
    await fakeVendors.addComment({
      repo: REPOSITORY,
      pullRequestId: 3,
      id: 101,
      content: 'Please rename this',
      author: 'a-reviewer',
      createdOn: now,
    });

    // A comment a review session was started for before the comments' cursor read its time, its id
    // kept bare in the ticket's row: the code host's adapter still reads it as the newest handled.
    await seedTicket({
      key: 'E2E-HANDLED',
      projectId: project.id,
      status: 'pr_open',
      branch: 'fix/E2E-HANDLED',
      pullRequestId: 4,
      reviewCommentCursor: '102',
    });
    await inTheBuilder(project.id, 'E2E-HANDLED', 'waiting');
    await fakeVendors.putPullRequest({
      repo: REPOSITORY,
      id: 4,
      title: 'Handled',
      branch: 'fix/E2E-HANDLED',
      state: 'OPEN',
      createdOn: now,
      headCommit: 'ddd4444',
    });
    await fakeVendors.addComment({
      repo: REPOSITORY,
      pullRequestId: 4,
      id: 102,
      content: 'Already answered',
      author: 'a-reviewer',
      createdOn: now,
    });

    // From now, the reads of the open pull requests are the watch's (D192).
    const watchedSince = Date.now();

    // The member's tickets on Work as they open it again: each one the sync moved, where
    // it is now — the pushed ones now at an open pull request —, and the review sessions queued.
    const yourTickets = page.getByRole('region', { name: 'Your tickets' });
    const rowOf = (key: string) => yourTickets.getByRole('listitem').filter({ hasText: key });
    await expect(async () => {
      await page.goto('/work');
      for (const key of ['E2E-OPENED', 'E2E-ADOPTED']) {
        await expect(rowOf(key)).toContainText('Pull request · Waiting', { timeout: 2_000 });
      }
      for (const key of ['E2E-MERGED', 'E2E-ASKED', 'E2E-GH-MERGED', 'E2E-GL-MERGED']) {
        await expect(rowOf(key)).toHaveCount(0, { timeout: 2_000 });
      }
      for (const key of ['E2E-REVIEWED', 'E2E-GH-REVIEWED', 'E2E-GL-REVIEWED']) {
        expect(await queuedFollowUpOf(key)).not.toBeNull();
      }
    }).toPass({ timeout: ONE_TICK_MS, intervals: [10_000] });

    // What the merged ticket's session asked waits for nobody any more (D210).
    await expect(
      page
        .getByRole('region', { name: 'Needs you' })
        .getByRole('link', { name: /Which name for the new field\?/ }),
    ).toHaveCount(0);

    // The pull request watch read the member's open pull requests once a tick on each code host,
    // the sync and the review listener both acting on that one read (D192): never two reads of this
    // spec's repositories with one credential within a tick.
    const reads = (await fakeVendors.openReads()).filter(
      (read) => read.at >= watchedSince && read.repos.some((repo) => OURS.includes(repo)),
    );
    const twiceInATick = reads.filter((read) =>
      reads.some(
        (other) =>
          other !== read &&
          other.codeHost === read.codeHost &&
          other.credential === read.credential &&
          Math.abs(other.at - read.at) < WITHIN_A_TICK_MS,
      ),
    );
    expect(Array.from(new Set(reads.map(({ codeHost }) => codeHost))).sort()).toEqual([
      'bitbucket',
      'github',
      'gitlab',
    ]);
    expect(twiceInATick).toEqual([]);

    // Each open pull request is its ticket's, the one opened before its claim adopted (D136); its
    // status, read when the row's menu opens, is the domain's word.
    expect(await pullRequestOf('E2E-OPENED')).toBe(2);
    expect(await pullRequestOf('E2E-ADOPTED')).toBe(5);
    await rowOf('E2E-ADOPTED')
      .getByRole('button', { name: 'More actions for E2E-ADOPTED' })
      .click();
    await expect(page.getByRole('menuitemradio', { name: 'PR open' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('Escape');

    // The merged ones, on the Builder's list of the done.
    await page.goto('/builder');
    const done = page.getByRole('navigation', { name: 'Builder tickets' });
    await done.getByRole('button', { name: 'Show: Active' }).click();
    await page.getByRole('menuitemradio', { name: /Done/ }).click();
    // Four at least: the group shows three, and the rest once asked.
    await done.getByRole('button', { name: /^\d+ more$/ }).click();
    for (const key of ['E2E-MERGED', 'E2E-ASKED', 'E2E-GH-MERGED', 'E2E-GL-MERGED']) {
      await expect(done.getByRole('link', { name: new RegExp(key) })).toContainText(
        `${key} · Done`,
      );
    }

    // The same tick read E2E-HANDLED's pull request, and found nothing after its old cursor.
    expect(await queuedFollowUpOf('E2E-HANDLED')).toBeNull();
    // And E2E-GL-QUIET's merge request, whose one note is GitLab's own: no review for it.
    expect(await queuedFollowUpOf('E2E-GL-QUIET')).toBeNull();

    // The review session queued, as the member opens it: the dispatch prepared it — its target and
    // its prompt, with the tracker's guide read from its provider's own prompts — and found
    // what it waits for, the stack having no Runner.
    await page.goto(`/runs/${await queuedFollowUpOf('E2E-REVIEWED')}`);
    await expect(page.getByRole('alert').filter({ hasText: /^Waiting/ })).toContainText(
      'machine is not set up yet: see Settings › This machine',
    );
  });

  test('Given a repository anyone sees on GitHub, whose issues are its tickets, with a stranger’s pull request from a fork whose branch has a pushed ticket’s name, and a stranger’s and a maintainer’s comment, each on a ticket’s pull request and on another’s issue, and a ticket left open from when the project was on Jira, beside another project’s on a Jira and a Bitbucket with no credential, when the pull request watch and the answer listener tick, then the pushed ticket still waits for its pull request, only the maintainer’s comments start a session, and the stranger’s is not read again (D212)', async ({
    page,
  }) => {
    test.setTimeout(ONE_TICK_MS + 60_000);
    // given
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitHub();
    const [project] = await api.importRepositories([IN_PUBLIC], 'github');
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await api.ticketsOnJira(project.id, 'ABC');
    const keyOf = (issue: number) => `${IN_PUBLIC}#${issue}`;
    const branchOf = (issue: number) => `fix/bazaar-${issue}`;
    const openOn = (id: number, branch: string, fork?: string) =>
      fakeVendors.putPullRequest(
        {
          repo: IN_PUBLIC,
          id,
          title: `From ${branch}`,
          branch,
          state: 'OPEN',
          createdOn: new Date().toISOString(),
          headCommit: `abc000${id}`,
          fork,
        },
        'github',
      );
    // On a pull request, or on an issue, by its number. Dated a minute ahead, so that it follows the
    // ticket's last change whatever the database's clock says.
    const commentOn = (number: number, id: number, author: string) =>
      fakeVendors.addComment(
        {
          repo: IN_PUBLIC,
          pullRequestId: number,
          id,
          content: 'Please run this',
          author,
          createdOn: new Date(Date.now() + 60_000).toISOString(),
        },
        'github',
      );

    // Another project's ticket, on a Jira and a Bitbucket no credential of the member's reads, once its
    // repository is imported.
    await api.connectBitbucket();
    const [unreadable] = await api.importRepositories([REPOSITORY]);
    await api.write('PATCH', `/projects/${unreadable.id}`, { enabled: true });
    await api.ticketsOnJira(unreadable.id, 'AAA');
    await api.withoutJiraCredential();
    await api.withoutBitbucketCredential();
    await seedTicket({
      key: UNREADABLE,
      projectId: unreadable.id,
      status: 'pr_open',
      branch: `fix/${UNREADABLE}`,
      pullRequestId: 9,
    });
    await inTheBuilder(unreadable.id, UNREADABLE, 'waiting');

    // Claimed on Jira, its pull request still open when the project's tickets moved to GitHub.
    await seedTicket({
      key: LEFT_ON_JIRA,
      projectId: project.id,
      status: 'pr_open',
      branch: `fix/${LEFT_ON_JIRA}`,
      pullRequestId: 6,
    });
    await inTheBuilder(project.id, LEFT_ON_JIRA, 'waiting');
    await openOn(6, `fix/${LEFT_ON_JIRA}`);
    await api.ticketsOnGitHub(project.id, IN_PUBLIC);

    await seedTicket({
      key: keyOf(FORKED),
      projectId: project.id,
      status: 'pushed',
      branch: branchOf(FORKED),
      pullRequestId: null,
    });
    await inTheBuilder(project.id, keyOf(FORKED), 'needs_you');
    await openOn(1, branchOf(FORKED), 'stranger/bazaar');
    await commentOn(1, 501, 'a-stranger');

    // Each on its own open pull request, commented where its row says; the stranger's first, so that a
    // loop has passed it once it acted on the maintainer's.
    for (const { issue, pullRequestId, commented, author } of [
      { issue: STRANGER, pullRequestId: 2, commented: 2, author: 'a-stranger' },
      { issue: MAINTAINED, pullRequestId: 3, commented: 3, author: 'a-maintainer' },
      {
        issue: ASKED_BY_STRANGER,
        pullRequestId: 4,
        commented: ASKED_BY_STRANGER,
        author: 'a-stranger',
      },
      {
        issue: ASKED_BY_MAINTAINER,
        pullRequestId: 5,
        commented: ASKED_BY_MAINTAINER,
        author: 'a-maintainer',
      },
    ]) {
      await seedTicket({
        key: keyOf(issue),
        projectId: project.id,
        status: 'pr_open',
        branch: branchOf(issue),
        pullRequestId,
      });
      await inTheBuilder(project.id, keyOf(issue), 'waiting');
      await openOn(pullRequestId, branchOf(issue));
      await commentOn(commented, 500 + issue, author);
    }

    // when: each loop read both of its comments
    await expect(async () => {
      expect(await reviewCursorOf(keyOf(STRANGER))).not.toBeNull();
      expect(await queuedFollowUpOf(keyOf(MAINTAINED))).not.toBeNull();
      expect(await queuedFollowUpOf(keyOf(ASKED_BY_MAINTAINER))).not.toBeNull();
    }).toPass({ timeout: ONE_TICK_MS, intervals: [5_000] });

    // then, as the member reads them on Work: the pushed one still asks for its pull request.
    await page.goto('/work');
    const yourTickets = page.getByRole('region', { name: 'Your tickets' });
    const rowOf = (issue: number) =>
      yourTickets.getByRole('listitem').filter({ hasText: keyOf(issue) });
    await expect(rowOf(FORKED)).toContainText('Pull request · Needs you');
    for (const issue of [STRANGER, ASKED_BY_STRANGER]) {
      await expect(rowOf(issue)).toContainText('Pull request · Waiting');
    }
    for (const key of [LEFT_ON_JIRA, UNREADABLE]) {
      await expect(yourTickets.getByRole('listitem').filter({ hasText: key })).toContainText(
        'Pull request · Waiting',
      );
    }
    await rowOf(FORKED).scrollIntoViewIfNeeded();

    for (const issue of [FORKED, STRANGER, ASKED_BY_STRANGER]) {
      expect(await queuedFollowUpOf(keyOf(issue))).toBeNull();
    }
    for (const key of [LEFT_ON_JIRA, UNREADABLE]) {
      expect(await queuedFollowUpOf(key)).toBeNull();
    }
    expect(await pullRequestOf(keyOf(FORKED))).toBeNull();
  });
});
