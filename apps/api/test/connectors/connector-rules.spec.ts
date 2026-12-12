import { describe, expect, test } from 'vitest';
import type { ConnectorRecord } from '../../src/connectors/connectors.interface';
import { ConnectorRulesUtils } from '../../src/connectors/utils/connector-rules.utils';
import { OWNER } from '../tenancy/owner-fixtures';

// Proves the delete refusals of `ConnectorRulesUtils`: a connector no project uses is deleted,
// one projects use is refused `CONNECTOR_IN_USE` naming them, and a built-in one is refused for
// being built in first.
const rules = new ConnectorRulesUtils();

const grafana: ConnectorRecord = {
  ...OWNER,
  id: 'connector-grafana',
  key: 'grafana',
  name: 'Grafana',
  description: '',
  kind: 'mcp',
  authMode: 'harness',
  authScheme: 'bearer',
  url: 'https://grafana.example.com/mcp',
  harnessServerName: 'Grafana',
  tracker: null,
  builtIn: false,
  status: 'unknown',
  statusMessage: null,
  checkedAt: null,
  credential: null,
  usedBy: [],
};

describe('ConnectorRulesUtils.deleteRefusal', () => {
  test('Given a connector of the member that no project uses, when it is deleted, then nothing refuses it', () => {
    expect(rules.deleteRefusal({ connector: grafana })).toBeNull();
  });

  test('Given a connector projects use, when it is deleted, then it is refused with the projects named', () => {
    const refusal = rules.deleteRefusal({
      connector: { ...grafana, usedBy: ['checkout', 'payments'] },
    });
    expect(refusal?.code).toBe('CONNECTOR_IN_USE');
    expect(refusal?.message).toBe(
      'Grafana is used by checkout, payments: choose another connector for them on Settings › Projects first',
    );
  });

  test('Given a built-in connector, when it is deleted, then it is refused for being built in first', () => {
    expect(
      rules.deleteRefusal({ connector: { ...grafana, builtIn: true, usedBy: ['checkout'] } })?.code,
    ).toBe('BUILT_IN_NOT_DELETABLE');
  });
});
