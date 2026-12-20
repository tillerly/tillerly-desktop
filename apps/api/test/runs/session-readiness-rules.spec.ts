import { describe, expect, test } from 'vitest';
import type { HarnessReadiness } from '../../src/harnesses/harnesses.interface';
import type { RunConnectors } from '../../src/connectors/connectors.interface';
import { NO_DEFAULT_MODEL, OWNER_IN_NO_TEAM } from '../../src/runs/planning/planning.constants';
import type { PreparationFacts, Target } from '../../src/runs/planning/planning.interface';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';
import { OnceUtils } from '../../src/runs/planning/utils/once.utils';
import { RunOwnerRulesUtils } from '../../src/runs/planning/utils/run-owner-rules.utils';
import { SessionReadinessRulesUtils } from '../../src/runs/planning/utils/session-readiness-rules.utils';
import type { PlannableRun } from '../../src/runs/runs.interface';
import { OWNER } from '../tenancy/owner-fixtures';

// The readiness table (`SessionReadinessRulesUtils`), the first row that blocks deciding: a run
// nothing blocks reads each fact in the order of the rows; a member in no team reads nothing after
// the owner; a target that drops the run reads no Runner nor harness; a Runner away blocks, coded
// by where it is (D150), before the harness is read; a harness not ready, then one with no model,
// each waits before the connectors are resolved; the connectors, the prompt's settings and the
// policy each block with their words. And `OnceUtils`: a fact read once, never when not asked.
const blocked = new BlockedUtils();
const rules = new SessionReadinessRulesUtils(blocked, new RunOwnerRulesUtils(blocked));

const RUN = {
  id: 'run-1',
  owner: OWNER,
  ownerName: 'Dora',
  planOwnerId: null,
  plan: null,
  planTicket: null,
} as unknown as PlannableRun;

// The run's target, its prompt with every setting it needs unless said otherwise.
const targetOf = (prompt: { text: string; missing: string[] } = { text: 'Triage', missing: [] }) =>
  ({
    prompt,
    connections: [],
    extraConnectorKeys: [],
    extraGrants: [],
  }) as unknown as Target;

// The owner's harness, ready with a model unless said otherwise.
const readinessOf = ({
  ok = true,
  message = 'Ready',
  defaultModelKey = 'sonnet',
}: {
  ok?: boolean;
  message?: string;
  defaultModelKey?: string | null;
} = {}): HarnessReadiness => ({
  ok,
  status: 'ok',
  message,
  harnessId: 'harness-1',
  harnessKey: 'claude',
  descriptor: {} as HarnessReadiness['descriptor'],
  binaryPath: null,
  servers: [],
  apiKey: null,
  defaultModelKey,
  version: '2.1.280',
});

// The run's connectors, with what blocks them (nothing unless said otherwise).
const connectorsOf = (blockers: string[] = []): RunConnectors => ({
  mcpServers: {},
  harnessNames: {},
  blockers,
});

const TARGET = targetOf();

// The facts of a run nothing blocks, with what a test changes, and the facts each row read, in order.
const factsOf = (change: Partial<Record<keyof PreparationFacts, unknown>> = {}) => {
  const read: string[] = [];
  const reading =
    <T>(name: string, value: T) =>
    () => {
      read.push(name);
      return Promise.resolve(value);
    };
  // A fact the change names is its own, and its read is not recorded; one it leaves out is read here.
  const {
    run = RUN,
    teamRuleHolds = reading('teamRuleHolds', true),
    target = reading('target', TARGET),
    readyTarget = reading('readyTarget', TARGET),
    waiting = reading('waiting', null),
    harness = reading('harness', readinessOf()),
    connectors = reading('connectors', connectorsOf()),
    policy = reading('policy', {}),
    policyRefusal = reading('policyRefusal', null),
  } = change;
  const facts = {
    run,
    teamRuleHolds,
    target,
    readyTarget,
    waiting,
    harness,
    connectors,
    policy,
    policyRefusal,
  } as PreparationFacts;
  return { facts, read };
};

describe('SessionReadinessRulesUtils: the first row that blocks a run decides', () => {
  test('Given a run nothing blocks, when the rows are read, then none blocks it, each fact read in the order of the rows', async () => {
    const { facts, read } = factsOf();

    expect(await rules.blockerOf(facts)).toBeNull();
    expect(read).toEqual([
      'teamRuleHolds',
      'target',
      'waiting',
      'harness',
      'harness',
      'connectors',
      'readyTarget',
      'policyRefusal',
    ]);
  });

  test('Given a member in no team, when the rows are read, then the run waits for a team and nothing after the owner is read', async () => {
    const { facts, read } = factsOf({ teamRuleHolds: () => Promise.resolve(false) });

    expect(await rules.blockerOf(facts)).toEqual({
      ok: false,
      reason: OWNER_IN_NO_TEAM,
      code: 'other',
      cancel: false,
    });
    expect(read).toEqual([]);
  });

  test("Given a target that drops the run, when the rows are read, then it is the target's blocker, and no Runner nor harness is read", async () => {
    const dropped = blocked.of('The plan no longer exists', true);
    const { facts, read } = factsOf({ target: () => Promise.resolve(dropped) });

    expect(await rules.blockerOf(facts)).toEqual(dropped);
    expect(read).toEqual(['teamRuleHolds']);
  });

  test("Given an owner's Runner that is away, when the rows are read, then the run waits with its reason, coded by where the Runner is (D150), before the harness is read", async () => {
    const { facts, read } = factsOf({
      waiting: () =>
        Promise.resolve({ state: 'not_paired', reason: "Bea's machine is not set up yet" }),
    });

    expect(await rules.blockerOf(facts)).toEqual({
      ok: false,
      reason: "Bea's machine is not set up yet",
      code: 'runner_not_paired',
      cancel: false,
    });
    expect(read).toEqual(['teamRuleHolds', 'target']);
  });

  test('Given a harness not ready, then one with no model, when the rows are read, then each waits with its own reason, before the connectors are resolved', async () => {
    const notReady = factsOf({
      harness: () => Promise.resolve(readinessOf({ ok: false, message: 'Log in to Claude Code' })),
    });
    const noModel = factsOf({
      harness: () => Promise.resolve(readinessOf({ defaultModelKey: null })),
    });

    expect(await rules.blockerOf(notReady.facts)).toEqual({
      ok: false,
      reason: 'Log in to Claude Code',
      code: 'other',
      cancel: false,
    });
    expect(await rules.blockerOf(noModel.facts)).toEqual({
      ok: false,
      reason: NO_DEFAULT_MODEL,
      code: 'other',
      cancel: false,
    });
    expect(noModel.read).not.toContain('connectors');
  });

  test('Given connectors that are not ready, a prompt missing settings, and a policy the harness cannot hold, when each is the only one, then each blocks with its words', async () => {
    const connectors = factsOf({
      connectors: () =>
        Promise.resolve(connectorsOf(['Atlassian has no credential', 'Datadog too'])),
    });
    const prompt = factsOf({
      readyTarget: () =>
        Promise.resolve(targetOf({ text: '', missing: ['worktreesDir', 'logsGuide'] })),
    });
    const policy = factsOf({
      policyRefusal: () => Promise.resolve('The harness x cannot guarantee that the Resolver …'),
    });

    expect(await rules.blockerOf(connectors.facts)).toEqual({
      ok: false,
      reason: 'Atlassian has no credential · Datadog too',
      code: 'other',
      cancel: false,
    });
    expect(await rules.blockerOf(prompt.facts)).toEqual({
      ok: false,
      reason: 'The prompt needs these settings: worktreesDir, logsGuide',
      code: 'other',
      cancel: false,
    });
    expect(await rules.blockerOf(policy.facts)).toEqual({
      ok: false,
      reason: 'The harness x cannot guarantee that the Resolver …',
      code: 'other',
      cancel: false,
    });
  });
});

describe('OnceUtils: a fact is read once, when it is first asked for', () => {
  test('Given a read never asked for, then it is never made; asked twice, then it is made once', async () => {
    let reads = 0;
    const once = new OnceUtils();
    const never = once.of(() => Promise.resolve((reads += 1)));
    const twice = once.of(() => Promise.resolve((reads += 10)));

    expect(reads).toBe(0);
    expect([await twice(), await twice()]).toEqual([10, 10]);
    expect(reads).toBe(10);
    expect(never).toBeTypeOf('function');
  });
});
