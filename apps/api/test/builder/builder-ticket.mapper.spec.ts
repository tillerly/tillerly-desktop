import { describe, expect, test } from 'vitest';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import type { BuilderStepRecord } from '../../src/builder/builder.interface';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { TIMELINE_EVENTS } from '../../src/builder/builder.constants';
import { domainEventSchema } from '../../src/domain-events/domain-events.validators';
import type { DomainEvent } from '../../src/domain-events/domain-events.types';
import type { StoredDomainEvent } from '../../src/domain-events/domain-events.interface';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';

// Proves `BuilderTicketMapper` and `BuilderTimelineUtils`: a moved Step (a new attempt, a finish,
// back to pending), the ticket's data, the timeline's state (the member it went to for
// `OwnerChanged`), its names — every event of the catalog but `RunBlocked` and
// `HumanActionOpened` — and `shown`, and the `OwnerChanged` of a ticket moving with its plan.
const mapper = new BuilderTicketMapper(
  new JsonUtils(),
  new BuilderTimelineUtils(),
  new TicketSessionsUtils(),
  new OwnerUtils(),
);
const at = new Date('2026-10-02T10:00:00Z');
const earlier = new Date('2026-10-01T10:00:00Z');

// A running Step of the first attempt, started earlier.
const step = (
  name: BuilderStepRecord['step'] = 'resolve',
  detail: BuilderStepRecord['detail'] = { runId: 'r1' },
): BuilderStepRecord => ({
  step: name,
  state: 'running',
  attempt: 1,
  detail,
  startedAt: earlier,
  finishedAt: null,
});

describe('BuilderTicketMapper.toStepData', () => {
  test('Given a new attempt, when the Step moves, then it counts it, starts now and merges the detail', () => {
    expect(
      mapper.toStepData(
        step(),
        { step: 'resolve', state: 'running', detail: { runId: 'r2' }, newAttempt: true },
        at,
      ),
    ).toEqual({
      state: 'running',
      detail: { runId: 'r2' },
      attempt: 2,
      startedAt: at,
      finishedAt: null,
    });
  });

  test('Given a Step that finishes, when it moves, then it keeps when it started and records when it finished', () => {
    const data = mapper.toStepData(step(), { step: 'resolve', state: 'done' }, at);

    expect(data.startedAt).toEqual(earlier);
    expect(data.finishedAt).toEqual(at);
    expect(data.attempt).toBe(1);
  });

  test('Given a Step back to pending, when it moves, then it has not started', () => {
    expect(
      mapper.toStepData(step('qa'), { step: 'qa', state: 'pending' }, at).startedAt,
    ).toBeNull();
  });

  test('Given a detail and a change naming some of its fields, when the Step moves, then a field named replaces its own, an undefined one clearing it, and the others are kept', () => {
    const data = mapper.toStepData(
      step('resolve', { runId: 'r1', error: 'The resolver failed', commit: 'abc123' }),
      { step: 'resolve', state: 'running', detail: { runId: 'r2', error: undefined } },
      at,
    );

    expect(data.detail).toStrictEqual({
      runId: 'r2',
      error: undefined,
      pullRequestId: undefined,
      commit: 'abc123',
    });
  });
});

describe('BuilderTicketMapper.toTicketData', () => {
  test('Given a closing reaction, when the ticket is written, then it is closed now', () => {
    expect(mapper.toTicketData({ changes: [], status: 'done' }, at)).toEqual({
      status: 'done',
      closedAt: at,
      qaDoneCommit: undefined,
      qaDoneAt: undefined,
    });
  });

  test('Given QA done, when the ticket is written, then it holds the commit and the time', () => {
    expect(mapper.toTicketData({ changes: [], qaDoneCommit: 'abc' }, at)).toMatchObject({
      qaDoneCommit: 'abc',
      qaDoneAt: at,
    });
  });
});

describe('BuilderTimelineUtils.stateOf', () => {
  test('Given the events of a ticket, when their state is read, then a status or a build state comes, and none for a commit', () => {
    const timeline = new BuilderTimelineUtils();

    expect(
      timeline.stateOf({
        name: 'TicketStatusChanged',
        payload: { ticketId: 't', projectId: 'p', status: 'merged' },
      }),
    ).toBe('merged');
    expect(
      timeline.stateOf({
        name: 'BuildChanged',
        payload: { ticketId: 't', projectId: 'p', commit: 'c', state: 'failed' },
      }),
    ).toBe('failed');
    expect(
      timeline.stateOf({
        name: 'HeadCommitChanged',
        payload: { ticketId: 't', projectId: 'p', commit: 'c' },
      }),
    ).toBeNull();
    expect(
      timeline.stateOf({
        name: 'OwnerChanged',
        payload: {
          planId: 'plan-1',
          from: { id: 'member-marco', name: 'Marco' },
          to: { id: 'member-lucia', name: 'Lucia' },
        },
      }),
    ).toBe('Lucia');
  });

  test("Given every event of the outbox, when the timeline's names are read, then they are all but a run's reason to wait (D150), a human action opened and a Permission request asked, which only the Runner app is told (D158, D154)", () => {
    const names = domainEventSchema.options.map((option) => option.shape.name.value);
    const notShown: readonly string[] = [
      'RunBlocked',
      'HumanActionOpened',
      'PermissionRequestAsked',
    ];

    expect(Array.from(TIMELINE_EVENTS).sort()).toEqual(
      names.filter((name) => !notShown.includes(name)).sort(),
    );
  });

  test('Given a stored RunBlocked and a stored RunQueued, when the timeline asks which it shows, then only the RunQueued', () => {
    const timeline = new BuilderTimelineUtils();
    const payload = {
      runId: 'run-1',
      actorType: 'resolver' as const,
      status: 'queued' as const,
      projectId: 'p',
      planId: null,
      planTicketId: null,
      followUpTicketId: null,
      error: null,
    };
    const stored = (event: DomainEvent): StoredDomainEvent => ({
      id: 1,
      tenantId: 'organization-acme',
      subjectKey: 'PAY-1',
      createdAt: new Date(0),
      event,
    });
    const blocked: DomainEvent = {
      name: 'RunBlocked',
      payload: {
        runId: payload.runId,
        actorType: payload.actorType,
        status: payload.status,
        projectId: payload.projectId,
        planId: payload.planId,
        planTicketId: payload.planTicketId,
        followUpTicketId: payload.followUpTicketId,
        error: payload.error,
        code: 'runner_offline',
      },
    };

    expect(timeline.shown(stored({ name: 'RunQueued', payload }))).toBe(true);
    expect(timeline.shown(stored(blocked))).toBe(false);
  });

  test('Given a Builder ticket moving with its plan, when its event is built, then it is told on its key, naming both members', () => {
    expect(
      mapper.toOwnerChanged(
        { id: 'bt-1', tenantId: 'organization-acme', key: 'PAY-7', projectId: 'p-1' },
        {
          planId: 'plan-1',
          from: { tenantId: 'organization-acme', memberId: 'member-marco' },
          to: { tenantId: 'organization-acme', memberId: 'member-lucia' },
          projectIds: new Map(),
          fromName: 'Marco',
          toName: 'Lucia',
        },
      ),
    ).toEqual({
      tenantId: 'organization-acme',
      subjectKey: 'PAY-7',
      event: {
        name: 'OwnerChanged',
        payload: {
          planId: 'plan-1',
          from: { id: 'member-marco', name: 'Marco' },
          to: { id: 'member-lucia', name: 'Lucia' },
        },
      },
    });
  });
});
