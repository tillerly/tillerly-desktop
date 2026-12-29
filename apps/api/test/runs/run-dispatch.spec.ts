import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { MoneyUtils } from '../../src/common/utils/money.utils';
import type { ConnectorHealthService } from '../../src/connectors/connector-health.service';
import { ProjectNotCheckedOut } from '@runner/src/projects/projects.errors';
import { JobNotStarted } from '../../src/runs/remote-runner/remote-runner.errors';
import { RunDispatchService } from '../../src/runs/dispatch/run-dispatch.service';
import type { RunEventsService } from '../../src/runs/dispatch/run-events.service';
import type { RunLogsService } from '../../src/runs/dispatch/run-logs.service';
import type { RunLifecycleRepository } from '../../src/runs/run-lifecycle.repository';
import type { RunPlanWorkRepository } from '../../src/runs/run-plan-work.repository';
import { Runner } from '../../src/runs/runner.port';
import type { RunnerWait } from '../../src/runners/runners.interface';
import type {
  LogEntry,
  RunJob,
  RunLogLine,
  RunnerResult,
} from '@tillerly/runner/protocol/runs/runs.interface';
import type {
  PlannableRun,
  RunFinishedEvent,
  RunFollowing,
  RunOutcome,
  RunPrompt,
  RunStart,
  RunStartedEvent,
} from '../../src/runs/runs.interface';
import type { RunLog } from '../../src/runs/dispatch/dispatch.interface';
import type { PlanConversationTurn, RunPlan } from '../../src/runs/planning/planning.interface';
import { DEFAULT_PROMPT, versionPrompt } from './run-prompt-fixtures';
import type { RunFinishWrite, RunStartWrite } from '../../src/runs/runs.types';
import { RunLogLinesUtils } from '../../src/runs/utils/run-log-lines.utils';
import { RunOutcomeUtils } from '../../src/runs/utils/run-outcome.utils';
import { SlotNameUtils } from '../../src/runs/utils/slot-name.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { testRunTokens } from '../common/test-config';
import { RunFollowersService } from '../../src/runs/remote-runner/run-followers.service';
import { runnerOfMember, userOfMember } from '../runners/runner-owners-fixtures';

// RunDispatchService.execute over stand-ins of its edges: a cancel never lost; what the Runner
// reports recorded — its log, its outcome and RunFinished once, a job it cannot start, a project it
// cannot check out —; the run token valid only with its owner's Runner (D94); and the prompt the
// run ran, written at its start.

// A colleague of the run's owner: their Runner may not use its token (D94).
const ANOTHER_MEMBER: OwnerRef = { tenantId: 'org-1', memberId: 'member-2' };

const run = {
  id: 'run-1',
  owner: { tenantId: 'org-1', memberId: 'member-1' },
  actorId: 'actor-1',
  slot: 1,
  actor: { type: 'triage' },
  projectId: null,
  project: null,
  planId: null,
  plan: null,
  planTicketId: null,
  planTicket: null,
} as unknown as PlannableRun;

const plan: RunPlan = {
  resolverCount: 1,
  planMessageIds: [],
  targetNote: null,
  harnessVersion: '2.1.280',
  prompt: DEFAULT_PROMPT,
  planConversation: null,
  job: {
    runId: 'run-1',
    harnessKey: 'claude',
    model: 'sonnet',
    timeoutMs: 60_000,
    prompt: 'Triage the logs',
    policy: { files: 'read', shell: 'none', git: { access: 'none' }, mcp: [] },
    resumeSessionId: null,
    tenant: { id: 'org-1', name: 'Acme' },
    workspace: {
      kind: 'repository',
      source: 'folder',
      project: {
        id: 'project-1',
        name: 'checkout',
        remoteUrl: null,
        cloneUrl: null,
        baseBranch: null,
        sshKeyPath: null,
      },
    },
    unreachableHosts: ['bitbucket.org', '*.bitbucket.org'],
    memberPolicy: { commands: [], destinations: [], secrets: [] },
    secrets: { harnessApiKey: null, mcpServers: {} },
  },
};

// The plan of the run, its prompt and its planner's conversation as a test says.
const planWith = (prompt: RunPrompt, planConversation: PlanConversationTurn | null): RunPlan => ({
  resolverCount: plan.resolverCount,
  planMessageIds: plan.planMessageIds,
  targetNote: plan.targetNote,
  harnessVersion: plan.harnessVersion,
  prompt,
  planConversation,
  job: plan.job,
});

const RESULT: RunnerResult = {
  result: {
    type: 'result',
    isError: false,
    durationMs: 3_000,
    numTurns: 3,
    costUsd: 0.5,
    summary: 'done',
    permissionDenials: ['WebFetch'],
  },
  failure: null,
  failureKind: null,
  sessionId: 'session-1',
  sandbox: null,
  refusedFolders: [],
};

// A Runner that does what each test scripts: it keeps the jobs it received and the cancels it was
// sent, and answers when the test says so.
class ScriptedRunner extends Runner {
  readonly jobs: RunJob[] = [];
  readonly cancels: string[] = [];

  constructor(
    private readonly script: (
      report: RunFollowing,
      runner: ScriptedRunner,
    ) => Promise<RunnerResult>,
    private readonly followers: RunFollowersService,
  ) {
    super();
  }

  run(owner: OwnerRef, job: RunJob, report: RunFollowing): Promise<RunnerResult> {
    this.jobs.push(job);
    // Held by the Runner of its owner's person, as RemoteRunner's followers hold it: its token resolves
    // for that Runner only (D94, D175).
    void this.followers.follow(userOfMember(owner), job.runId, report, null);
    return this.script(report, this);
  }

  resume(): Promise<RunnerResult> {
    return Promise.reject(new Error('not held'));
  }

  cancel(_owner: OwnerRef, runId: string): Promise<boolean> {
    this.cancels.push(runId);
    return Promise.resolve(this.jobs.some((job) => job.runId === runId));
  }

  stopReported(): void {}

  waitOf(): Promise<RunnerWait | null> {
    return Promise.resolve(null);
  }

  waitAtStart(): Promise<number> {
    return Promise.resolve(0);
  }

  onConnect(): void {}

  onChange(): void {}
}

// What the dispatch did: the starts it told, with how many jobs the Runner had received by then, the
// outcome it wrote, what it announced, the lines of the run's log, the conversation ids it stored.
interface Seen {
  started: StartTold[];
  finished: RunOutcome[];
  announced: RunFinishedEvent[];
  lines: LogEntry[];
  sessionIds: string[];
}

// A start the dispatch told its listeners, and how many jobs the Runner had received when it did.
interface StartTold {
  event: RunStartedEvent;
  jobsBefore: number;
}

// The run's log as the dispatch sees it: the lines it was given, numbered as a writer numbers them.
const logOf = (seen: Seen): RunLog => {
  let last = 0;
  return {
    get lastSeq() {
      return last;
    },
    append: (entry: LogEntry) => {
      last += 1;
      seen.lines.push(entry);
    },
    writeBatch: (lines: readonly RunLogLine[]) => {
      last = Math.max(last, ...lines.map((line) => line.seq));
      seen.lines.push(...lines);
      return Promise.resolve();
    },
    flush: () => Promise.resolve(),
  };
};

// A dispatch over stand-ins of its edges. `start` and `finish` answer as the repository would;
// `duringStart` runs while the run is being started, as a Stop from the dashboard would.
const dispatchWith = ({
  started = 'started',
  recorded = 'recorded',
  duringStart = () => undefined,
  script = () => Promise.resolve(RESULT),
  prepared = plan,
}: {
  started?: RunStartWrite;
  recorded?: RunFinishWrite;
  duringStart?: (dispatch: RunDispatchService) => void;
  script?: (report: RunFollowing, runner: ScriptedRunner) => Promise<RunnerResult>;
  prepared?: RunPlan;
}) => {
  const seen: Seen = { started: [], finished: [], announced: [], lines: [], sessionIds: [] };
  const followers = new RunFollowersService();
  const tokens = testRunTokens(followers);
  const runner = new ScriptedRunner(script, followers);
  const starts: RunStart[] = [];
  const runs = {
    start: (_id: string, start: RunStart) => {
      starts.push(start);
      duringStart(dispatch);
      return Promise.resolve(started);
    },
    finish: (_id: string, outcome: RunOutcome) => {
      seen.finished.push(outcome);
      return Promise.resolve(recorded);
    },
    setSessionId: (_id: string, sessionId: string) => {
      seen.sessionIds.push(sessionId);
      return Promise.resolve();
    },
  } as unknown as RunLifecycleRepository;
  const dispatch = new RunDispatchService(
    runs,
    { bindPlanMessages: () => Promise.resolve() } as unknown as RunPlanWorkRepository,
    runner,
    { open: () => logOf(seen), reopen: () => logOf(seen) } as unknown as RunLogsService,
    tokens,
    { recordHarnessServers: () => Promise.resolve() } as unknown as ConnectorHealthService,
    {
      emitStarted: (event: RunStartedEvent) => {
        seen.started.push({ event, jobsBefore: runner.jobs.length });
        return Promise.resolve();
      },
      emitFinished: (event: RunFinishedEvent) => {
        seen.announced.push(event);
        return Promise.resolve();
      },
    } as unknown as RunEventsService,
    new RunOutcomeUtils(new MoneyUtils()),
    new RunLogLinesUtils(new RunOutcomeUtils(new MoneyUtils())),
    new SlotNameUtils(),
    new OptionalUtils(),
    new ErrorUtils(),
  );
  return { dispatch, execute: () => dispatch.execute(run, prepared), seen, runner, tokens, starts };
};

describe('RunDispatchService.execute: a cancel is never lost', () => {
  test('Given a run cancelled while it was dispatched, when the dispatch starts it, then nothing is sent to the Runner, written or announced', async () => {
    const { execute, seen, runner } = dispatchWith({ started: 'not_queued' });

    await execute();

    expect({ jobs: runner.jobs, finished: seen.finished, announced: seen.announced }).toEqual({
      jobs: [],
      finished: [],
      announced: [],
    });
  });

  test('Given a Stop while the run is being started, when it is executed, then the job never reaches the Runner and the run ends cancelled, announced once', async () => {
    const { execute, seen, runner } = dispatchWith({
      duringStart: (dispatch) => expect(dispatch.stop('run-1')).toBe(true),
    });

    await execute();

    expect(runner.jobs).toEqual([]);
    expect(seen.finished.map((outcome) => [outcome.status, outcome.error])).toEqual([
      ['cancelled', 'Cancelled from the dashboard'],
    ]);
    expect(seen.announced.map((event) => event.status)).toEqual(['cancelled']);
  });

  test("Given Stop now while a run of the person is being started, when it is executed, then its job never reaches the Runner and it ends cancelled; another person's Stop now leaves it", async () => {
    const { owner } = run;
    const other = { tenantId: owner.tenantId, memberId: 'another-member' };
    const { execute, seen, runner } = dispatchWith({
      duringStart: (dispatch) => {
        expect(dispatch.stopOf([other])).toEqual([]);
        expect(dispatch.stopOf([other, owner])).toEqual(['run-1']);
      },
    });

    await execute();

    expect(runner.jobs).toEqual([]);
    expect(seen.finished.map((outcome) => outcome.status)).toEqual(['cancelled']);
  });

  test('Given a running run, when the dashboard stops it, then the cancel is forwarded to the Runner and the outcome it reports is recorded', async () => {
    const { execute, seen, runner, dispatch } = dispatchWith({
      script: (_report, scripted) => {
        expect(dispatch.stop('run-1')).toBe(true);
        expect(scripted.cancels).toEqual(['run-1']);
        return Promise.resolve({
          result: null,
          failureKind: 'cancelled' as const,
          failure: 'Cancelled from the dashboard',
          sessionId: null,
          sandbox: null,
          refusedFolders: [],
        });
      },
    });

    await execute();

    expect(runner.cancels).toEqual(['run-1']);
    expect(seen.finished.map((outcome) => outcome.status)).toEqual(['cancelled']);
    expect(seen.announced.map((event) => event.status)).toEqual(['cancelled']);
  });

  test('Given a run cancelled in the database before its outcome was written, when it ends, then RunFinished is not announced again', async () => {
    const { execute, seen } = dispatchWith({ recorded: 'not_running' });

    await execute();

    expect(seen.finished).toHaveLength(1);
    expect(seen.announced).toEqual([]);
  });
});

describe('RunDispatchService.execute: what the Runner reports is recorded', () => {
  test('Given a job its Runner could not start for a link, when the run ends, then it is recorded as refused, with that link (D206)', async () => {
    const link = { kind: 'link' as const, path: '/Users/dora/checkout/shared' };
    const { execute, seen } = dispatchWith({
      script: () => Promise.reject(new JobNotStarted('a link leads out of it', [link])),
    });

    await execute();

    expect(seen.finished).toMatchObject([
      { status: 'failed', failureKind: 'job_refused', refusedFolders: [link] },
    ]);
  });

  test('Given a Runner that reports log lines and a result, when the run ends, then its log, outcome and RunFinished come from that report', async () => {
    const { execute, seen } = dispatchWith({
      script: async (report) => {
        await report.logs([{ seq: 2, kind: 'text', message: 'Reading the logs', nested: false }]);
        report.init({ type: 'init', sessionId: 'session-1', mcpServers: [] });
        await report.logs([{ seq: 3, kind: 'stderr', message: 'a warning' }]);
        return RESULT;
      },
    });

    await execute();

    expect(seen.lines.map((line) => [line.kind, line.message])).toEqual([
      ['system', 'Triage starting on its task with sonnet'],
      ['text', 'Reading the logs'],
      ['stderr', 'a warning'],
      ['result', '■ Finished in 0m 3s · 3 turns · $0.50 · denied: WebFetch'],
    ]);
    expect(seen.finished).toEqual([
      expect.objectContaining({
        status: 'succeeded',
        durationMs: 3_000,
        numTurns: 3,
        costUsd: 0.5,
        summary: 'done',
        error: null,
        permissionDenials: ['WebFetch'],
      }),
    ]);
    expect(seen.announced).toEqual([
      expect.objectContaining({ status: 'succeeded', summary: 'done', sessionId: 'session-1' }),
    ]);
  });

  test('Given a harness started again, the second time with no conversation id, when the run ends, then only the id it gave is stored', async () => {
    const { execute, seen } = dispatchWith({
      script: (report) => {
        report.init({ type: 'init', sessionId: 'session-1', mcpServers: [] });
        report.init({ type: 'init', mcpServers: [] });
        return Promise.resolve(RESULT);
      },
    });

    await execute();

    expect(seen.sessionIds).toEqual(['session-1']);
  });

  test("Given a ready plan, when the run starts, then the Runner receives a plain job carrying the run token, valid only with its owner's Runner, its hash written on the run (D94), revoked once the run ends", async () => {
    let tokenWhileRunning: string | null = null;
    let tokenOfAnother: string | null = null;
    const { execute, runner, tokens, starts } = dispatchWith({
      script: (_report, scripted) => {
        const token = scripted.jobs[0]?.secrets.runToken ?? '';
        tokenWhileRunning = tokens.resolve(token, runnerOfMember(run.owner))?.runId ?? null;
        tokenOfAnother = tokens.resolve(token, runnerOfMember(ANOTHER_MEMBER))?.runId ?? null;
        return Promise.resolve(RESULT);
      },
    });

    await execute();

    const [job] = runner.jobs;
    expect(job).toBeDefined();
    expect(JSON.parse(JSON.stringify(job))).toStrictEqual(job);
    expect(job).toStrictEqual({
      ...plan.job,
      secrets: { ...plan.job.secrets, runToken: job?.secrets.runToken },
      // after the line the dispatch wrote: "Triage starting on …"
      logSeq: 1,
    });
    expect(tokenWhileRunning).toBe('run-1');
    expect(tokenOfAnother).toBeNull();
    expect(starts.map(({ runTokenHash }) => runTokenHash)).toEqual([
      tokens.hashOf(job?.secrets.runToken ?? ''),
    ]);
    expect(tokens.resolve(job?.secrets.runToken ?? '', runnerOfMember(run.owner))).toBeNull();
  });

  test('Given a Runner that cannot start the job, when the run is executed, then it ends failed with the reason, announced once', async () => {
    const { execute, seen } = dispatchWith({
      script: () => Promise.reject(new Error('No adapter for the harness codex')),
    });

    await execute();

    expect(seen.finished.map((outcome) => [outcome.status, outcome.error])).toEqual([
      ['failed', 'The run could not start: No adapter for the harness codex'],
    ]);
    expect(seen.announced).toHaveLength(1);
  });

  test('Given a Runner that cannot check out the project of the job, when the run is executed, then it ends failed saying which project and why', async () => {
    const { execute, seen } = dispatchWith({
      script: () => Promise.reject(new ProjectNotCheckedOut('checkout')),
    });

    await execute();

    expect(seen.finished.map((outcome) => [outcome.status, outcome.error])).toEqual([
      [
        'failed',
        'The run could not start: checkout cannot be checked out on this machine: it is not in the repositories folder',
      ],
    ]);
  });
});

describe('RunDispatchService.execute: the prompt a run ran, recorded at its start', () => {
  test('Given a run prepared with its owner’s active version, when it starts, then its start writes the version and the core’s revision, and its listeners are told before the job reaches the Runner', async () => {
    const { execute, seen, starts, runner } = dispatchWith({
      prepared: planWith(versionPrompt('version-3'), null),
    });

    await execute();

    expect(starts.map((start) => start.prompt)).toEqual([versionPrompt('version-3')]);
    expect(seen.started).toEqual([
      {
        event: { runId: 'run-1', prompt: versionPrompt('version-3'), planConversation: null },
        jobsBefore: 0,
      },
    ]);
    expect(runner.jobs).toHaveLength(1);
  });

  test('Given a run prepared with its Default prompt, when it starts, then its start writes no version and the revisions of both parts', async () => {
    const { execute, starts } = dispatchWith({});

    await execute();

    expect(starts.map((start) => start.prompt)).toEqual([DEFAULT_PROMPT]);
  });

  test.each([
    ['starts its conversation', true],
    ['resumes its conversation', false],
  ])(
    'Given a planner turn that %s, when it starts, then its listeners are told its conversation as the plan says',
    async (_, starts) => {
      const planConversation = { planId: 'plan-1', starts };
      const { execute, seen } = dispatchWith({
        prepared: planWith(versionPrompt('version-3'), planConversation),
      });

      await execute();

      expect(seen.started.map((told) => told.event)).toEqual([
        { runId: 'run-1', prompt: versionPrompt('version-3'), planConversation },
      ]);
    },
  );

  test('Given a run cancelled while it was dispatched, when the dispatch starts it, then no listener is told it started', async () => {
    const { execute, seen } = dispatchWith({
      started: 'not_queued',
      prepared: planWith(versionPrompt('version-3'), { planId: 'plan-1', starts: true }),
    });

    await execute();

    expect(seen.started).toEqual([]);
  });
});

describe('RunDispatchService.execute: the service stopping', () => {
  test('Given a run whose harness the shutdown stops, when the Runner answers, then nothing is written or announced and the token is revoked', async () => {
    let tokenOfJob = '';
    const { execute, seen, dispatch, tokens } = dispatchWith({
      script: (_report, scripted) => {
        tokenOfJob = scripted.jobs[0]?.secrets.runToken ?? '';
        dispatch.beforeApplicationShutdown();
        return Promise.resolve({
          failureKind: 'no_result' as const,
          result: null,
          failure: 'The harness exited with code null without a result',
          sessionId: null,
          sandbox: null,
          refusedFolders: [],
        });
      },
    });

    await execute();

    expect({ finished: seen.finished, announced: seen.announced }).toEqual({
      finished: [],
      announced: [],
    });
    expect(tokens.resolve(tokenOfJob, runnerOfMember(run.owner))).toBeNull();
  });
});
