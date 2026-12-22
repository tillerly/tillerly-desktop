import { describe, expect, test } from 'vitest';
import { connectorView, projectView } from '@/mocks/fixtures/workspace';
import { logsLineOf, notCheckedOf } from './triage-projects';

// What a triage project's line says of its Logs connector: its name; one never tested, that it is
// not checked yet, as Settings › Connectors says it; none, that it has no Logs connector.
const DATADOG = { connectorId: 'connector-datadog', connectorKey: 'datadog', name: 'Datadog' };

const reading = (logs: typeof DATADOG | null) =>
  projectView({
    connectors: { tickets: null, documentation: null, logs },
  });

describe('notCheckedOf', () => {
  test('Given Datadog authorized in the harness and never checked, and Slack checked, when the connectors are read, then Datadog alone is not checked', () => {
    const connectors = [
      connectorView({ id: 'connector-datadog', authMode: 'harness', status: 'unknown' }),
      connectorView({ id: 'connector-slack', authMode: 'harness', status: 'ok' }),
    ];

    expect(Array.from(notCheckedOf(connectors))).toEqual(['connector-datadog']);
  });

  test('Given the connectors not read yet, when they are asked, then none is said not checked', () => {
    expect(notCheckedOf(undefined).size).toBe(0);
  });
});

describe('logsLineOf', () => {
  test.each([
    {
      state: 'Datadog never tested',
      logs: DATADOG,
      notChecked: new Set(['connector-datadog']),
      line: 'logsNotChecked',
    },
    { state: 'Datadog checked', logs: DATADOG, notChecked: new Set<string>(), line: 'logs' },
    { state: 'no Logs connector', logs: null, notChecked: new Set<string>(), line: 'none' },
  ])(
    'Given a project with $state, when its line is said, then it is $line',
    ({ logs, notChecked, line }) => {
      expect(logsLineOf(reading(logs), notChecked).kind).toBe(line);
    },
  );
});
