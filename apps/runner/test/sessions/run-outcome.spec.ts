import { describe, expect, test } from 'vitest';
import { MoneyUtils } from '../../src/common/utils/money.utils';
import type { FailureFacts } from '../../src/protocol/runs/runs.interface';
import type { StopReason } from '../../src/protocol/runs/runs.types';
import { RunOutcomeUtils } from '../../src/sessions/utils/run-outcome.utils';

// Why a run failed before its agent could decide, in words and as a kind (D159): the kind tells the
// API whether its member is asked and where it is fixed.
const outcomes = new RunOutcomeUtils(new MoneyUtils());

const factsOf = (
  stopReason: StopReason,
  exit: FailureFacts['exit'],
  hasResult: boolean,
): FailureFacts => ({
  stopReason,
  unknownServers: ['claude.ai Gmail'],
  missingServers: ['Atlassian (not loaded)', 'claude.ai Datadog (needs-auth)'],
  missingServersHelp: 'Store a credential for its connector on the Connectors page',
  exit,
  hasResult,
  lastStderr: 'Not logged in',
  timeoutMs: 30 * 60_000,
});

describe('RunOutcomeUtils.failureOf (D159)', () => {
  test('Given each way a process is stopped, when its failure is told, then its kind names it: the member’s cancel, the timeout, MCP servers nothing hid, MCP servers given that did not load, the Runner’s own stop', () => {
    const kinds = (
      ['cancelled', 'timeout', 'unknown_servers', 'servers_missing', 'shutdown'] as const
    ).map((reason) => outcomes.failureOf(factsOf(reason, { code: null }, false))?.kind);

    expect(kinds).toEqual([
      'cancelled',
      'timeout',
      'unknown_servers',
      'servers_missing',
      'interrupted',
    ]);
  });

  test('Given a session stopped because servers it is given did not load, when its failure is told, then it names each with its status and says what its member does (D182)', () => {
    expect(outcomes.failureOf(factsOf('servers_missing', { code: null }, false))).toEqual({
      message:
        'MCP servers this session is given did not load, so it was stopped before its agent worked: Atlassian (not loaded), claude.ai Datadog (needs-auth). Store a credential for its connector on the Connectors page',
      kind: 'servers_missing',
    });
  });

  test('Given a harness that did not start, when its failure is told, then it is harness_missing, with what the system said', () => {
    const failure = outcomes.failureOf(
      factsOf(null, { code: null, error: new Error('spawn claude ENOENT') }, false),
    );

    expect(failure).toEqual({
      message: 'The harness did not start: spawn claude ENOENT',
      kind: 'harness_missing',
    });
  });

  test('Given a harness that exited with no result, when its failure is told, then it is no_result, with its last stderr line; with a result, there is none', () => {
    expect(outcomes.failureOf(factsOf(null, { code: 1 }, false))).toEqual({
      message: 'The harness exited with code 1 without a result: Not logged in',
      kind: 'no_result',
    });
    expect(outcomes.failureOf(factsOf(null, { code: 0 }, true))).toBeNull();
  });
});
