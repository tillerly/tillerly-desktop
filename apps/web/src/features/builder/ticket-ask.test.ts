import { describe, expect, test } from 'vitest';
import { builderTicket, steps } from '@/mocks/fixtures/builder';
import { askOf } from './ticket-ask';

// Proves the ask of a Builder ticket: QA waiting named with what it waits for, a red build with its
// error, and nothing while a session works or once the flow ended.
describe('askOf', () => {
  test('Given QA waiting for the member, when the page asks, then it names QA and what it waits for', () => {
    const qa = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ resolve: 'done', pull_request: 'waiting', ci: 'done', qa: 'needs_you' }),
    });

    expect(askOf(qa)).toEqual({
      step: 'qa',
      title: 'ask.title.needs_you',
      text: 'ask.qa.needs_you',
      error: null,
    });
  });

  test('Given a red build, when the page asks, then it says the build failed, with its error', () => {
    const red = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ resolve: 'done', pull_request: 'waiting', ci: 'failed' }).map((view) => ({
        step: view.step,
        state: view.state,
        blockedReason: view.blockedReason,
        attempt: view.attempt,
        detail: view.step === 'ci' ? { error: 'npm test exited with 1' } : {},
        startedAt: view.startedAt,
        finishedAt: view.finishedAt,
      })),
    });

    expect(askOf(red)).toEqual({
      step: 'ci',
      title: 'ask.title.failed',
      text: 'ask.ci.failed',
      error: 'npm test exited with 1',
    });
  });

  test('Given a session at work, or a flow that ended, when the page asks, then it asks nothing', () => {
    expect(askOf(builderTicket())).toBeNull();
    expect(
      askOf(
        builderTicket({
          status: 'done',
          currentStep: null,
          steps: steps({ qa: 'needs_you' }),
        }),
      ),
    ).toBeNull();
  });
});
