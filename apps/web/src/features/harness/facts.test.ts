import type { HarnessConfigurationView } from '@tillerly/contracts/harnesses/harnesses.types';
import { describe, expect, test } from 'vitest';
import { harnessInUse } from '@/mocks/fixtures/harness';
import { harnessFactsOf } from './facts';

// A configuration with what the last check found: its version, its path, when and where it ran.
const checked = (
  version: string | null,
  resolvedBinaryPath: string | null,
  checkedAt: string | null,
  checkedOn: string | null,
): HarnessConfigurationView => {
  const configuration = harnessInUse().configuration;
  return {
    binaryPath: configuration.binaryPath,
    resolvedBinaryPath,
    authMode: configuration.authMode,
    defaultModelId: configuration.defaultModelId,
    status: configuration.status,
    statusMessage: configuration.statusMessage,
    version,
    checkedAt,
    checkedOn,
    answer: configuration.answer,
  };
};

const keysOf = (configuration: HarnessConfigurationView): string[] =>
  harnessFactsOf(configuration).map((fact) => fact.key);

describe('harnessFactsOf', () => {
  test('Given a harness never checked, when its facts are listed, then none is said: not even that its CLI was not found', () => {
    expect(keysOf(checked(null, null, null, null))).toEqual([]);
  });

  test('Given a check that found no CLI, when its facts are listed, then it says so, and when and where it was checked', () => {
    expect(keysOf(checked(null, null, '2026-12-19T10:00:00.000Z', 'MacBook'))).toEqual([
      'facts.cliNotFound',
      'facts.checkedOn',
    ]);
  });

  test('Given a check that found the CLI, when its facts are listed, then its version and its path come first, the path in code type and the other values empty', () => {
    const facts = harnessFactsOf(
      checked('2.1.4', '/usr/local/bin/claude', '2026-12-19T10:00:00.000Z', null),
    );

    expect(facts.map((fact) => fact.key)).toEqual(['facts.version', 'facts.path', 'facts.checked']);
    expect(facts[1]).toEqual({
      key: 'facts.path',
      values: { version: '', path: '/usr/local/bin/claude', when: '', machine: '' },
      style: 'path',
    });
  });
});
