import { describe, expect, test } from 'vitest';
import { builderTicket, steps } from '@/mocks/fixtures/builder';
import { actingActionOf, pullRequestActionOf, stepActionOf, waitingActionOf } from './step-actions';

// Proves the actions a Builder ticket offers: a Step's (`stepActionOf`) — the plan, Fix the build
// on a red build, Read the comments on an open pull request, Resume, QA done, nothing while a
// session is on it nor on a colleague's ticket —, the ticket's while its pull request is open
// (`actingActionOf`, `pullRequestActionOf`), and the foot of the page while nothing asks.
describe('stepActionOf', () => {
  test('Given the plan waiting for the member, when its action is asked, then it opens the plan', () => {
    expect(stepActionOf(builderTicket({ steps: steps({ plan: 'needs_you' }) }), 'plan', true)).toBe(
      'openPlan',
    );
  });

  test('Given a red build on a resumable ticket, when its action is asked, then it is Fix the build', () => {
    const ticket = builderTicket({
      steps: steps({ ci: 'failed' }),
      deliveryTicket: { id: 't', resumeAs: 'fix_build' },
    });

    expect(stepActionOf(ticket, 'ci', true)).toBe('fixBuild');
  });

  test('Given a red build with no ticket to resume, when its action is asked, then it falls back to the plan', () => {
    expect(stepActionOf(builderTicket({ steps: steps({ ci: 'failed' }) }), 'ci', true)).toBe(
      'openPlan',
    );
  });

  test('Given a pull request open with no red build, when its action is asked, then it is Read the comments', () => {
    const ticket = builderTicket({
      steps: steps({ pull_request: 'waiting' }),
      deliveryTicket: { id: 't', resumeAs: 'review' },
    });

    expect(stepActionOf(ticket, 'pull_request', true)).toBe('readComments');
    expect(stepActionOf(ticket, 'pull_request', false)).toBe('none');
  });

  test('Given a pull request open with a red build, when its action is asked, then it is Fix the build; with a session on it, nothing, not the plan', () => {
    const red = builderTicket({
      steps: steps({ pull_request: 'waiting', ci: 'failed' }),
      deliveryTicket: { id: 't', resumeAs: 'fix_build' },
    });
    const busy = builderTicket({
      steps: steps({ pull_request: 'waiting' }),
      deliveryTicket: { id: 't', resumeAs: null },
    });

    expect(stepActionOf(red, 'pull_request', true)).toBe('fixBuild');
    expect(stepActionOf(busy, 'pull_request', true)).toBe('none');
  });

  test('Given a Step that is Resume, when its action is asked, then it is named by what Resume starts: a ticket waiting for a human with no red build resumes it', () => {
    const ticket = builderTicket({
      steps: steps({ resolve: 'needs_you' }),
      deliveryTicket: { id: 't', resumeAs: 'resume' },
    });

    expect(stepActionOf(ticket, 'resolve', true)).toBe('resume');
  });

  test('Given a pull request waiting for a human with a red build, when the action of the ticket is asked, then it is Fix the build; with a question only, or a pull request to open, it is Open Work', () => {
    const red = builderTicket({
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'done',
        resolve: 'done',
        pull_request: 'needs_you',
        ci: 'failed',
      }),
      deliveryTicket: { id: 't', resumeAs: 'fix_build' },
    });
    const question = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ plan: 'done', publish: 'done', resolve: 'done', pull_request: 'needs_you' }),
      deliveryTicket: { id: 't', resumeAs: 'resume' },
    });
    const toOpen = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ plan: 'done', publish: 'done', resolve: 'done', pull_request: 'needs_you' }),
      deliveryTicket: { id: 't', resumeAs: null },
    });

    expect(actingActionOf(red, true)).toBe('fixBuild');
    expect(stepActionOf(red, 'ci', true)).toBe('fixBuild');
    expect(actingActionOf(red, false)).toBe('none');
    expect(stepActionOf(question, 'pull_request', true)).toBe('openWork');
    expect(stepActionOf(toOpen, 'pull_request', true)).toBe('openWork');
  });

  test('Given QA waiting for the member, when its action is asked, then it is QA done', () => {
    expect(stepActionOf(builderTicket({ steps: steps({ qa: 'needs_you' }) }), 'qa', true)).toBe(
      'qaDone',
    );
  });

  test('Given a declined ticket, when any action is asked, then there is none', () => {
    expect(
      stepActionOf(
        builderTicket({ status: 'declined', steps: steps({ qa: 'needs_you' }) }),
        'qa',
        true,
      ),
    ).toBe('none');
  });
});

describe("stepActionOf, on a colleague's ticket", () => {
  test('Given a Step that acts on the ticket, when a colleague reads it, then nothing is offered; its plan still opens', () => {
    expect(stepActionOf(builderTicket({ steps: steps({ qa: 'needs_you' }) }), 'qa', false)).toBe(
      'none',
    );
    expect(
      stepActionOf(builderTicket({ steps: steps({ plan: 'needs_you' }) }), 'plan', false),
    ).toBe('openPlan');
  });
});

describe('actingActionOf and pullRequestActionOf, while the pull request is open', () => {
  const OPEN = {
    plan: 'done',
    publish: 'skipped',
    resolve: 'done',
    pull_request: 'waiting',
  } as const;

  test("Given QA waiting for the member, when the ticket's actions are asked, then QA done comes first and Read the comments beside it", () => {
    const ticket = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ ...OPEN, ci: 'done', qa: 'needs_you' }),
      deliveryTicket: { id: 't', resumeAs: 'review' },
    });

    expect(actingActionOf(ticket, true)).toBe('qaDone');
    expect(pullRequestActionOf(ticket, true)).toBe('readComments');
  });

  test("Given a red build, when the ticket's actions are asked, then Fix the build comes first, and nothing beside it", () => {
    const ticket = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ ...OPEN, ci: 'failed' }),
      deliveryTicket: { id: 't', resumeAs: 'fix_build' },
    });

    expect(actingActionOf(ticket, true)).toBe('fixBuild');
    expect(pullRequestActionOf(ticket, true)).toBe('none');
  });

  test("Given a build running and nothing waiting for the member, when the ticket's actions are asked, then Read the comments comes first, and nothing beside it", () => {
    const ticket = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ ...OPEN, ci: 'running' }),
      deliveryTicket: { id: 't', resumeAs: 'review' },
    });

    expect(actingActionOf(ticket, true)).toBe('readComments');
    expect(pullRequestActionOf(ticket, true)).toBe('none');
  });
});

describe('waitingActionOf, at the foot of the page while nothing asks', () => {
  // A ticket whose pull request is open on the reviewers, its build in the state given.
  const inReview = (ci: 'running' | 'failed', resumeAs: 'review' | 'fix_build' | null) =>
    builderTicket({
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'skipped',
        resolve: 'done',
        pull_request: 'waiting',
        ci,
      }),
      deliveryTicket: { id: 't', resumeAs },
    });

  test('Given a pull request waiting on the reviewers, no session on it, when the foot is read, then it offers Read the comments to its owner, nothing to a colleague', () => {
    const ticket = inReview('running', 'review');

    expect(waitingActionOf(ticket, true)).toBe('readComments');
    expect(waitingActionOf(ticket, false)).toBe('none');
  });

  test('Given a session already on the pull request, when the foot is read, then it offers nothing', () => {
    expect(waitingActionOf(inReview('running', null), true)).toBe('none');
  });

  test('Given a red build, when the foot is read, then it offers nothing: the ask card offers Fix the build', () => {
    expect(waitingActionOf(inReview('failed', 'fix_build'), true)).toBe('none');
  });

  test('Given a resolver at work and no pull request yet, when the foot is read, then it offers nothing', () => {
    const resolving = builderTicket({
      currentStep: 'resolve',
      steps: steps({ plan: 'done', publish: 'skipped', resolve: 'running' }),
    });

    expect(waitingActionOf(resolving, true)).toBe('none');
  });
});
