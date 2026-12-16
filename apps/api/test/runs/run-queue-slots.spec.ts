import { describe, expect, test } from 'vitest';
import type { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import type { RunPlannerService } from '../../src/runs/planning/run-planner.service';
import type { RunQueueRepository } from '../../src/runs/queue/run-queue.repository';
import type { RunLifecycleRepository } from '../../src/runs/run-lifecycle.repository';
import type { Runner } from '../../src/runs/runner.port';
import type { NewFollowUp, PlannableRun, RunnerArrival } from '../../src/runs/runs.interface';
import type { Blocked } from '../../src/runs/planning/planning.interface';
import type { RunBlock } from '../../src/runs/runs.interface';
import type { RunnerChangeListener, RunnerConnectListener } from '../../src/runs/runs.types';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { runQueueOver } from './run-queue-fixtures';

// The queue's slots: one session per slot, each member's own in every organization (D45, D58); why
// a session behind a busy slot waits once its member's Runner changed (D150); and a follow-up
// queued on the resolver that holds its ticket, even one turned off (D58).

// A queued resolver session of a member of an organization on its slot, as the repository answers it.
const resolverRun = (
  id: string,
  tenantId: string,
  slot: number,
  memberId = `member-of-${tenantId}`,
): PlannableRun =>
  ({
    id,
    owner: { tenantId, memberId },
    actorId: 'actor-resolver',
    slot,
    projectId: `project-of-${tenantId}`,
    planId: null,
    planTicketId: null,
    blockedReason: null,
  }) as PlannableRun;

// Waits for what the queue does on its own: a turn of the event loop at a time.
const eventually = async (check: () => boolean, ms = 2_000): Promise<void> => {
  const deadline = Date.now() + ms;
  while (!check() && Date.now() < deadline) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

// The queue over a repository that answers the given queued runs, a planner that finds every one
// ready and a dispatch whose sessions never end: what it starts holds its slot.
const queueOver = (queued: PlannableRun[]) => {
  const started: string[] = [];
  let connect: RunnerConnectListener = () => Promise.resolve();
  const { reconciliation } = runQueueOver({
    queue: {
      queued: () => Promise.resolve(queued),
      findRunning: () => Promise.resolve([]),
      ownersOfRunning: () => Promise.resolve([]),
    } as unknown as RunQueueRepository,
    lifecycle: { markInterrupted: () => Promise.resolve(0) } as unknown as RunLifecycleRepository,
    planner: {
      prepare: () => Promise.resolve({ ok: true, plan: {} }),
    } as unknown as RunPlannerService,
    dispatcher: {
      execute: (run: PlannableRun) => {
        started.push(run.id);
        return new Promise(() => undefined);
      },
      heldIds: () => [],
    } as unknown as RunDispatchService,
    runner: {
      onConnect: (listener: RunnerConnectListener) => {
        connect = listener;
      },
      onChange: () => undefined,
    } as unknown as Runner,
  });
  reconciliation.onApplicationBootstrap();
  const arrival: RunnerArrival = {
    userId: 'user-of-acme',
    owners: [{ tenantId: 'acme', memberId: 'member-of-acme' }],
    runs: [],
  };
  return { started, runnerSaysHello: () => connect(arrival) };
};

describe("One session per slot, each member's own slots (D45, D58)", () => {
  test('Given resolver 1 queued in two organizations and a second session on one of them, when the queue dispatches, then both organizations start theirs at once and the second waits for its slot', async () => {
    const { started, runnerSaysHello } = queueOver([
      resolverRun('acme-1', 'acme', 1),
      resolverRun('globex-1', 'globex', 1),
      resolverRun('acme-1-again', 'acme', 1),
    ]);

    await runnerSaysHello();
    await eventually(() => started.length >= 2);

    expect(started).toEqual(['acme-1', 'globex-1']);
  });

  test('Given resolver 1 queued for two members of one organization and a second session of one of them, when the queue dispatches, then both members start theirs at once and the second waits for its slot', async () => {
    const { started, runnerSaysHello } = queueOver([
      resolverRun('dora-1', 'acme', 1, 'member-of-acme'),
      resolverRun('bea-1', 'acme', 1, 'member-bea'),
      resolverRun('dora-1-again', 'acme', 1, 'member-of-acme'),
    ]);

    await runnerSaysHello();
    await eventually(() => started.length >= 2);

    expect(started).toEqual(['dora-1', 'bea-1']);
  });
});

// The queue over runs whose first holds its slot for good, the planner holding the others by
// `blockerOf` (the rules alone) as the test says, and what the waits written and cleared are.
const behindABusySlot = (
  queued: PlannableRun[],
  blockerOf: (run: PlannableRun) => Blocked | null,
) => {
  const blocks: { id: string; code: RunBlock['code'] }[] = [];
  const unblocked: string[] = [];
  const started: string[] = [];
  let connect: RunnerConnectListener = () => Promise.resolve();
  let change: RunnerChangeListener = () => undefined;
  const { reconciliation } = runQueueOver({
    queue: {
      // A run started is running: the repository no longer answers it as queued.
      queued: () => Promise.resolve(queued.filter((run) => !started.includes(run.id))),
      findRunning: () => Promise.resolve([]),
      ownersOfRunning: () => Promise.resolve([]),
    } as unknown as RunQueueRepository,
    lifecycle: {
      markInterrupted: () => Promise.resolve(0),
      block: (id: string, block: RunBlock) =>
        Promise.resolve(void blocks.push({ id, code: block.code })),
      unblock: (id: string) => Promise.resolve(void unblocked.push(id)),
    } as unknown as RunLifecycleRepository,
    planner: {
      prepare: () => Promise.resolve({ ok: true, plan: {} }),
      blockerOf: (run: PlannableRun) => Promise.resolve(blockerOf(run)),
    } as unknown as RunPlannerService,
    dispatcher: {
      execute: (run: PlannableRun) => {
        started.push(run.id);
        return new Promise(() => undefined);
      },
      heldIds: () => [],
    } as unknown as RunDispatchService,
    runner: {
      onConnect: (listener: RunnerConnectListener) => {
        connect = listener;
      },
      onChange: (listener: RunnerChangeListener) => {
        change = listener;
      },
    } as unknown as Runner,
  });
  reconciliation.onApplicationBootstrap();
  const acme: OwnerRef = { tenantId: 'acme', memberId: 'member-of-acme' };
  return {
    blocks,
    unblocked,
    started,
    runnerSaysHello: () => connect({ userId: 'user-of-acme', owners: [acme], runs: [] }),
    runnerChanged: (owner: OwnerRef = acme) => change(owner),
  };
};

const OFFLINE: Blocked = {
  ok: false,
  reason: "member-of-acme's machine (acme-laptop) is offline: open Tillerly Desktop on it",
  code: 'runner_offline',
  cancel: false,
};

describe("Why a session behind a busy slot waits, after its member's Runner changed (D150)", () => {
  test('Given a second session of a slot that holds one, when its member pairs a Runner, then the pass reads its rules again and writes the Runner it waits for; with no change, it is left as it was', async () => {
    const { blocks, started, runnerSaysHello, runnerChanged } = behindABusySlot(
      [resolverRun('acme-1', 'acme', 1), resolverRun('acme-1-again', 'acme', 1)],
      () => OFFLINE,
    );
    await runnerSaysHello();
    await eventually(() => started.length >= 1);
    expect(blocks).toEqual([]);

    runnerChanged();
    await eventually(() => blocks.length >= 1);

    expect(started).toEqual(['acme-1']);
    expect(blocks).toEqual([{ id: 'acme-1-again', code: 'runner_offline' }]);
  });

  test('Given a session behind a busy slot that nothing else holds, when its member’s Runner changes, then its reason is cleared: it waits for its slot only', async () => {
    const { unblocked, started, runnerSaysHello, runnerChanged } = behindABusySlot(
      [resolverRun('acme-1', 'acme', 1), resolverRun('acme-1-again', 'acme', 1)],
      () => null,
    );
    await runnerSaysHello();
    await eventually(() => started.length >= 1);

    runnerChanged();
    await eventually(() => unblocked.length >= 1);

    expect(unblocked).toEqual(['acme-1-again']);
  });

  test("Given another member's session behind their busy slot, when this member's Runner changes, then theirs is left as it was", async () => {
    const { blocks, unblocked, started, runnerSaysHello, runnerChanged } = behindABusySlot(
      [
        resolverRun('bea-1', 'acme', 1, 'member-bea'),
        resolverRun('bea-1-again', 'acme', 1, 'member-bea'),
      ],
      () => OFFLINE,
    );
    await runnerSaysHello();
    await eventually(() => started.length >= 1);

    runnerChanged();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(blocks).toEqual([]);
    expect(unblocked).toEqual([]);
  });
});

describe('A follow-up on a resolver turned off (D58: no takeover)', () => {
  test('Given a ticket held by resolver 3 of a member who now runs 2, when its follow-up is queued, then it is queued on resolver 3, where it waits, not on resolver 1', async () => {
    const created: { slot: number }[] = [];
    const { queue } = runQueueOver({
      queue: {
        findActor: () =>
          Promise.resolve({
            id: 'actor-resolver',
            type: 'resolver',
            name: 'Resolver',
            configuration: { instances: 2 },
          }),
        queued: () => Promise.resolve([]),
      } as unknown as RunQueueRepository,
      lifecycle: {
        queueFollowUp: (input: NewFollowUp) => {
          created.push({ slot: input.slot });
          return Promise.resolve({ id: 'run-1' });
        },
      } as unknown as RunLifecycleRepository,
    });

    await queue.enqueueFollowUp(
      {
        id: 'ticket-1',
        owner: { tenantId: 'acme', memberId: 'member-of-acme' },
        projectId: 'project-of-acme',
        slot: 3,
      },
      'manual',
    );

    expect(created).toEqual([{ slot: 3 }]);
  });
});
