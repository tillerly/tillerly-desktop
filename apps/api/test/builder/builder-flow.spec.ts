import { describe, expect, test } from 'vitest';
import { BUILDER_FLOW, START_STATES } from '../../src/builder/builder.constants';
import type { BuilderTicketRecord, StepChange } from '../../src/builder/builder.interface';
import type {
  BuilderStep,
  BuilderStepDetail,
  BuilderStepState,
} from '../../src/builder/builder.types';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { OWNER } from '../tenancy/owner-fixtures';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// Proves how `BuilderFlowUtils` moves the Steps on every fact and action: the current Step; the
// revision (the planner's answer and failure, Implement, the publish before it); the resolver
// (new attempts, `pr_open`, `needs_human`, a decline, a merge before QA); CI and QA on a head
// commit, QA Done and its readiness; and a ticket started without a plan, `plan` and `publish`
// skipped and `resolve` current.
const flow = new BuilderFlowUtils(new OptionalUtils());

type StepOverrides = Partial<
  Record<BuilderStep, { state?: BuilderStepState; detail?: BuilderStepDetail }>
>;

const ticket = (
  steps: StepOverrides = {},
  overrides: Partial<BuilderTicketRecord> = {},
): BuilderTicketRecord => ({
  id: 'bt1',
  tenantId: OWNER.tenantId,
  owner: OWNER,
  key: 'PAY-7',
  summary: 'Checkout fails',
  projectId: 'p1',
  projectName: 'checkout',
  origin: 'started',
  planId: 'plan1',
  planTicket: null,
  status: 'active',
  qaDoneCommit: null,
  qaDoneAt: null,
  closedAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  steps: BUILDER_FLOW.map((step) => ({
    step,
    state: steps[step]?.state ?? START_STATES.started[step],
    attempt: 0,
    detail: steps[step]?.detail ?? {},
    startedAt: null,
    finishedAt: null,
  })),
  ...overrides,
});

const run = (overrides: Partial<Parameters<BuilderFlowUtils['onRunStarted']>[1]> = {}) => ({
  runId: 'r1',
  actorType: 'resolver' as const,
  status: 'running' as const,
  projectId: 'p1',
  planId: null,
  planTicketId: 'pt1',
  followUpTicketId: null,
  error: null,
  ...overrides,
});

const states = (changes: StepChange[]) => changes.map(({ step, state }) => `${step}:${state}`);

describe('BuilderFlowUtils.currentStep', () => {
  test('Given a new ticket, when its current Step is asked, then it is the plan', () => {
    expect(flow.currentStep(ticket())).toBe('plan');
  });

  test('Given the plan done and the publisher skipped, when the current Step is asked, then it is resolve', () => {
    expect(
      flow.currentStep(ticket({ plan: { state: 'done' }, publish: { state: 'skipped' } })),
    ).toBe('resolve');
  });

  test('Given a declined ticket, when its current Step is asked, then there is none', () => {
    expect(flow.currentStep(ticket({}, { status: 'declined' }))).toBeNull();
  });
});

describe('BuilderFlowUtils, the revision', () => {
  test('Given the planner answered, when its run finishes, then the plan waits for the member', () => {
    const { changes } = flow.onRunFinished(
      ticket(),
      run({ actorType: 'planner', planId: 'plan1', planTicketId: null, status: 'succeeded' }),
    );

    expect(states(changes)).toEqual(['plan:needs_you']);
  });

  test('Given the planner failed, when its run finishes, then the plan failed with its error', () => {
    const { changes } = flow.onRunFinished(
      ticket(),
      run({ actorType: 'planner', status: 'failed', error: 'timeout' }),
    );

    expect(changes).toEqual([
      {
        step: 'plan',
        state: 'failed',
        detail: { runId: 'r1', error: 'timeout' },
        newAttempt: undefined,
      },
    ]);
  });

  test('Given Implement on an unchanged T1, when it is requested, then the plan is done and the publisher skipped', () => {
    const { changes } = flow.onImplementationRequested(ticket({ plan: { state: 'needs_you' } }), {
      ticketChanged: false,
    });

    expect(states(changes)).toEqual(['plan:done', 'publish:skipped']);
  });

  test('Given Implement on a changed T1, when it is requested, then the publisher still waits', () => {
    const { changes } = flow.onImplementationRequested(ticket({ plan: { state: 'needs_you' } }), {
      ticketChanged: true,
    });

    expect(states(changes)).toEqual(['plan:done']);
  });

  test('Given T1 published before Implement, when the plan is published, then implementation is requested', () => {
    const reaction = flow.onPlanPublished(
      ticket({ plan: { state: 'needs_you' }, publish: { state: 'running' } }),
    );

    expect(states(reaction.changes)).toEqual(['publish:done']);
    expect(reaction.requestImplementation).toBe(true);
  });

  test('Given the plan already done, when the plan is published, then implementation is not requested again', () => {
    expect(flow.onPlanPublished(ticket({ plan: { state: 'done' } })).requestImplementation).toBe(
      false,
    );
  });
});

describe('BuilderFlowUtils, the resolver', () => {
  test('Given a resolver session the Step has not seen, when it starts, then it is a new attempt', () => {
    expect(flow.onRunStarted(ticket(), run()).changes).toEqual([
      {
        step: 'resolve',
        state: 'running',
        detail: { runId: 'r1', error: undefined },
        newAttempt: true,
      },
    ]);
  });

  test('Given the same session delivered twice, when it starts again, then nothing moves', () => {
    expect(
      flow.onRunStarted(ticket({ resolve: { state: 'running', detail: { runId: 'r1' } } }), run())
        .changes,
    ).toEqual([]);
  });

  test('Given a first session that ended well without pushing, when it finishes, then resolve failed and says to resume', () => {
    const { changes } = flow.onRunFinished(
      ticket({ resolve: { state: 'running', detail: { runId: 'r1' } } }),
      run({ status: 'succeeded' }),
    );

    expect(changes[0]?.state).toBe('failed');
    expect(changes[0]?.detail?.error).toContain('resume');
  });

  test('Given a review session that ended well, when it finishes, then resolve is done again', () => {
    const { changes } = flow.onRunFinished(
      ticket({ resolve: { state: 'running', detail: { runId: 'r1' } } }),
      run({ status: 'succeeded', followUpTicketId: 'dt1', planTicketId: null }),
    );

    expect(states(changes)).toEqual(['resolve:done']);
  });

  test('Given the pull request opened, when the ticket is pr_open, then resolve is done and the pull request waits', () => {
    const { changes } = flow.onTicketStatusChanged(
      ticket({ resolve: { state: 'running' } }),
      'pr_open',
    );

    expect(states(changes)).toEqual(['resolve:done', 'pull_request:waiting']);
  });

  test('Given a question before the pull request, when the ticket needs a human, then resolve needs the member', () => {
    expect(
      states(
        flow.onTicketStatusChanged(ticket({ resolve: { state: 'running' } }), 'needs_human')
          .changes,
      ),
    ).toEqual(['resolve:needs_you']);
  });

  test('Given a question on an open pull request, when the ticket needs a human, then the pull request needs the member', () => {
    const open = ticket({ resolve: { state: 'done' }, pull_request: { state: 'waiting' } });

    expect(states(flow.onTicketStatusChanged(open, 'needs_human').changes)).toEqual([
      'pull_request:needs_you',
    ]);
  });

  test('Given a declined pull request, when the ticket is declined, then the flow closes as declined', () => {
    const reaction = flow.onTicketStatusChanged(
      ticket({ pull_request: { state: 'waiting' } }),
      'declined',
    );

    expect(states(reaction.changes)).toEqual(['pull_request:closed', 'merge:closed']);
    expect(reaction.status).toBe('declined');
  });

  test('Given a merge before QA, when the ticket is merged, then the flow is done anyway', () => {
    const reaction = flow.onTicketStatusChanged(ticket({ qa: { state: 'needs_you' } }), 'merged');

    expect(states(reaction.changes)).toEqual(['pull_request:done', 'merge:done']);
    expect(reaction.status).toBe('done');
  });
});

describe('BuilderFlowUtils, CI and QA', () => {
  test('Given a new head commit, when it is announced, then the CI waits for its builds and QA is to do again', () => {
    const reaction = flow.onHeadCommitChanged(
      ticket({ ci: { state: 'done', detail: { commit: 'old' } }, qa: { state: 'done' } }),
      { commit: 'new', headCommit: 'new' },
    );

    expect(reaction.changes).toEqual([
      { step: 'ci', state: 'waiting', detail: { commit: 'new' }, newAttempt: true },
      { step: 'qa', state: 'pending', detail: undefined, newAttempt: undefined },
    ]);
  });

  test('Given the head commit the CI already follows, when it is announced again, then nothing moves', () => {
    expect(
      flow.onHeadCommitChanged(ticket({ ci: { detail: { commit: 'abc' } } }), {
        commit: 'abc',
        headCommit: 'abc',
      }).changes,
    ).toEqual([]);
  });

  test.each([
    ['a newer head the ticket is at', 'newer'],
    ['no head any more, its ticket claimed again', null],
  ])(
    'Given a head commit announced late, after %s, when it is delivered, then the CI goes on following the head it has',
    (_, headCommit) => {
      const followed = ticket({ ci: { state: 'running', detail: { commit: 'newer' } } });

      expect(flow.onHeadCommitChanged(followed, { commit: 'older', headCommit }).changes).toEqual(
        [],
      );
    },
  );

  test('Given a green build of the head commit, when it is announced, then the CI is done and QA waits for the member', () => {
    const { changes } = flow.onBuildChanged(
      ticket({ ci: { state: 'running', detail: { commit: 'abc' } } }),
      'abc',
      'passed',
    );

    expect(states(changes)).toEqual(['ci:done', 'qa:needs_you']);
  });

  test('Given QA already done on this commit, when its build is green again, then QA stays done', () => {
    const done = ticket({ ci: { detail: { commit: 'abc' } } }, { qaDoneCommit: 'abc' });

    expect(states(flow.onBuildChanged(done, 'abc', 'passed').changes)).toEqual([
      'ci:done',
      'qa:done',
    ]);
  });

  test('Given a build of an older commit, when it is announced, then nothing moves', () => {
    expect(
      flow.onBuildChanged(ticket({ ci: { detail: { commit: 'new' } } }), 'old', 'failed').changes,
    ).toEqual([]);
  });

  test('Given a green build and QA waiting, when QA is done, then it holds for that commit', () => {
    const ready = ticket({
      ci: { state: 'done', detail: { commit: 'abc' } },
      qa: { state: 'needs_you' },
    });

    expect(flow.qaReady(ready)).toBe(true);
    expect(flow.onQaDone(ready)).toEqual({
      changes: [{ step: 'qa', state: 'done', detail: undefined, newAttempt: undefined }],
      qaDoneCommit: 'abc',
    });
  });

  test('Given a red build, when QA is asked, then it is not ready', () => {
    expect(flow.qaReady(ticket({ ci: { state: 'failed' }, qa: { state: 'pending' } }))).toBe(false);
  });
});

describe('BuilderFlowUtils: started without a plan', () => {
  const skipped = (): StepOverrides => ({
    plan: { state: 'skipped' },
    publish: { state: 'skipped' },
  });

  test('Given a new ticket started without a plan, when its reaction is asked, then plan and publish are skipped, and the resolver is the current Step', () => {
    const fresh = ticket();

    const reaction = flow.onStartedWithoutPlan(fresh);

    expect(states(reaction.changes)).toEqual(['plan:skipped', 'publish:skipped']);
    expect(flow.currentStep(ticket(skipped()))).toBe('resolve');
  });

  test('Given plan and publish skipped, when the implementation is requested and the resolver’s session is queued and starts, then they stay skipped and only resolve moves', () => {
    const started = ticket(skipped());

    expect(
      states(flow.onImplementationRequested(started, { ticketChanged: false }).changes),
    ).toEqual([]);
    expect(
      states(flow.onImplementationRequested(started, { ticketChanged: true }).changes),
    ).toEqual([]);
    expect(states(flow.onRunQueued(started, run()).changes)).toEqual([]);
    expect(states(flow.onRunStarted(started, run()).changes)).toEqual(['resolve:running']);
  });

  test('Given plan and publish skipped, when the plan is published after all, then the Builder requests no implementation of its own', () => {
    expect(flow.onPlanPublished(ticket(skipped()))).toEqual({
      changes: [],
      requestImplementation: false,
    });
  });
});
