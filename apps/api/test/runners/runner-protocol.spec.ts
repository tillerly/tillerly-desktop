import { describe, expect, test } from 'vitest';
import { RUNNER_PROTOCOL_VERSION } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import {
  FIRST_INDEPENDENT_RUNNER_PROTOCOL,
  OLDEST_RUNNER_PROTOCOL,
} from '../../src/runners/runners.constants';
import { RUNNER_UPDATE } from '@tillerly/runner/protocol/runners/runners.constants';
import { RunnerProtocolUtils } from '../../src/runners/utils/runner-protocol.utils';
import type { RunnerRecord } from '../../src/runners/runners.interface';

// RunnerProtocolUtils (D117, D137): the oldest wire accepted is the version before the current one
// and never older than 2; the current, the oldest and a later version accepted, version 1 and 0
// refused naming the update command; a Runner outdated only after a refused hello.

const protocol = new RunnerProtocolUtils();

// A paired Runner whose last hello spoke this version of the channel; null before its first hello.
const runnerSpeaking = (protocolVersion: number | null): RunnerRecord => ({
  id: 'runner-1',
  userId: 'user-1',
  name: 'laptop',
  pairedAt: new Date(0),
  lastSeenAt: null,
  version: null,
  protocolVersion,
});

describe('The channel a Runner speaks, as the API accepts it (D117, D137)', () => {
  test('The oldest accepted is the version before the current one, never older than the first independent Runner', () => {
    expect(OLDEST_RUNNER_PROTOCOL).toBe(
      Math.max(RUNNER_PROTOCOL_VERSION - 1, FIRST_INDEPENDENT_RUNNER_PROTOCOL),
    );
    expect(FIRST_INDEPENDENT_RUNNER_PROTOCOL).toBe(2);
  });

  test.each([
    ['the current version', RUNNER_PROTOCOL_VERSION],
    ['the oldest accepted', OLDEST_RUNNER_PROTOCOL],
    ['a later version', RUNNER_PROTOCOL_VERSION + 1],
  ])('Given %s, then the hello is accepted', (_case, protocolVersion) => {
    expect(protocol.refusalOf(protocolVersion)).toBeNull();
  });

  test.each([
    ['the version before the oldest accepted', OLDEST_RUNNER_PROTOCOL - 1],
    ['version 1, the Runners published before D137, whose resolvers would fail every job', 1],
    ['version 0, a Runner older than 8f-1', 0],
  ])(
    'Given %s, then the hello is refused RUNNER_TOO_OLD, naming how to update',
    (_case, protocolVersion) => {
      const refusal = protocol.refusalOf(protocolVersion);

      expect(refusal).toMatchObject({ code: 'RUNNER_TOO_OLD' });
      expect(refusal?.message).toContain(RUNNER_UPDATE);
    },
  );

  test('Given no hello yet, or an accepted one, then the Runner is not outdated; a refused one is', () => {
    expect(protocol.isOutdated(runnerSpeaking(null))).toBe(false);
    expect(protocol.isOutdated(runnerSpeaking(RUNNER_PROTOCOL_VERSION))).toBe(false);
    expect(protocol.isOutdated(runnerSpeaking(1))).toBe(true);
  });
});
