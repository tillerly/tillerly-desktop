import { describe, expect, test } from 'vitest';
import { TicketSelectionUtils } from '../../src/runs/planning/utils/ticket-selection.utils';
import { ciProviders } from './ci-fixtures';

// `TicketSelectionUtils` over the CI providers the plug-ins bring (`ciProviders`): the
// `{{ticketSelection}}` text — no ticket skips Phase B; a red build fixed on the same branch with
// its failed builds; a planned ticket taken without searching; a review answering its comments; a
// resumed ticket reading the answers given — and the extras of a target: a fix of a build Buildkite
// failed needs Buildkite's connector and no vendor server (D163), one a provider no plug-in brings
// failed needs none, any other session nothing more than its actor.
const selections = new TicketSelectionUtils(ciProviders());

describe('TicketSelectionUtils.selectionFor', () => {
  test('Given no ticket for the session, when rendered, then the resolver skips Phase B instead of searching the ticket tracker', () => {
    // when
    const text = selections.selectionFor(null);

    // then
    expect(text).toContain('Skip Phase B');
    expect(text).not.toContain('JQL');
  });

  test('Given a pull request with a red build, when rendered, then the resolver fixes it on the same branch, with the failed builds, and gives back a ticket it left waiting for a human', () => {
    // when
    const text = selections.selectionFor({
      source: 'fix_build',
      key: 'ACME-4',
      pullRequestId: 12,
      builds: [
        {
          provider: 'buildkite',
          pipeline: 'Checkout',
          webUrl: 'https://buildkite.com/acme/checkout/builds/7',
        },
      ],
      trackerSince: null,
    });

    // then
    expect(text).toContain('This session fixes the CI build of PR #12 of ACME-4');
    expect(text).toContain('Checkout (https://buildkite.com/acme/checkout/builds/7)');
    expect(text).toContain('push to the same branch');
    expect(text).toContain('Read the comments of ACME-4 on the ticket tracker, all of them');
    expect(text).toContain('set it back to `pr_open` when nothing it asked is still open');
    expect(
      selections.noteOf({
        source: 'fix_build',
        key: 'ACME-4',
        pullRequestId: 12,
        builds: [],
        trackerSince: null,
      }),
    ).toBe('fixes the build of ACME-4');
  });

  test('Given a planned ticket, when rendered, then the resolver takes it without searching', () => {
    // when
    const text = selections.selectionFor({
      source: 'plan',
      key: 'ACME-9',
      position: 2,
      type: 'story',
      planTitle: 'Refunds',
      branch: null,
    });

    // then
    expect(text).toContain('This session implements ACME-9, ticket T2 of the plan "Refunds"');
    expect(text).not.toContain('JQL');
  });
});

describe('TicketSelectionUtils.selectionFor with new review comments', () => {
  test('Given a session started by new comments on a pull request, when rendered, then the resolver answers them and takes no new ticket', () => {
    // when
    const text = selections.selectionFor({
      source: 'review',
      key: 'ACME-7',
      pullRequestId: 412,
      trackerSince: new Date('2026-10-14T07:27:21.000Z'),
    });

    // then
    expect(text).toContain(
      'review comments on PR #412 of ACME-7: new ones from a reviewer, on the pull request or on its ticket, or the member asked',
    );
    expect(text).toContain(
      'Read the comments of ACME-7 on the ticket tracker, written after 2026-10-14T07:27:21.000Z, when the previous session on it started',
    );
    expect(text).toContain(
      'steps A4 and A5.1 to A5.6 even when the pull request has no new comment',
    );
    expect(text).toContain("A5.7 is for the pull request's comments only");
    expect(text).toContain('skip the rest of Phase B');
    expect(
      selections.noteOf({
        source: 'review',
        key: 'ACME-7',
        pullRequestId: 412,
        trackerSince: null,
      }),
    ).toBe('answers the review of ACME-7');
  });
});

describe('TicketSelectionUtils.selectionFor when resuming a ticket', () => {
  test('Given a ticket left waiting for a human, when rendered, then the resolver reads the answers given in the dashboard and goes on, or asks again with ask_questions (D159)', () => {
    // when
    const text = selections.selectionFor({
      source: 'resume',
      key: 'ACME-7',
      status: 'needs_human',
      branch: 'feat/ACME-7',
      type: 'story',
    });

    // then
    expect(text).toContain('resumes ACME-7');
    expect(text).toContain('waiting for a human');
    expect(text).toContain('Skip the ticket search, the claim and the assignment');
    expect(text).toContain('go on with B2');
    expect(text).toContain('made from its pushed branch `feat/ACME-7`');
    expect(text).toContain("the human's answers to the questions you last asked on it");
    expect(text).toContain('call `ask_questions` again');
    expect(text).toContain('write nothing on the ticket tracker');
    expect(
      selections.noteOf({
        source: 'resume',
        key: 'ACME-7',
        status: 'needs_human',
        branch: null,
        type: 'bug',
      }),
    ).toBe('resumes ACME-7');
  });
});

describe('TicketSelectionUtils.extrasFor', () => {
  const selections = new TicketSelectionUtils(ciProviders());
  const failedOn = (provider: string) => ({
    provider,
    pipeline: 'Checkout',
    webUrl: 'https://ci.example/acme/checkout/builds/7',
  });

  test("Given a fix of a build Buildkite failed, when its extras are asked, then it needs Buildkite's connector and is granted no vendor server — it reads the logs over REST through the workflow server's own tools (D163)", () => {
    expect(
      selections.extrasFor({
        source: 'fix_build',
        key: 'ACME-4',
        pullRequestId: 1,
        builds: [failedOn('buildkite'), failedOn('buildkite')],
        trackerSince: null,
      }),
    ).toEqual({
      connectorKeys: ['buildkite'],
      grants: [],
    });
  });

  test('Given a fix of a build a provider no plug-in brings any more failed, when its extras are asked, then it needs no MCP server', () => {
    expect(
      selections.extrasFor({
        source: 'fix_build',
        key: 'ACME-4',
        pullRequestId: 1,
        builds: [failedOn('gone-ci')],
        trackerSince: null,
      }),
    ).toEqual({ connectorKeys: [], grants: [] });
  });

  test('Given any other session, when its extras are asked, then it needs nothing more than its actor', () => {
    expect(
      selections.extrasFor({
        source: 'review',
        key: 'ACME-4',
        pullRequestId: 1,
        trackerSince: null,
      }),
    ).toEqual({
      connectorKeys: [],
      grants: [],
    });
    expect(selections.extrasFor(null)).toEqual({ connectorKeys: [], grants: [] });
  });
});
