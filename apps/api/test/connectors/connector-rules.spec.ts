import { describe, expect, test } from 'vitest';
import type { ConnectorRecord } from '../../src/connectors/connectors.interface';
import { ConnectorRulesUtils } from '../../src/connectors/utils/connector-rules.utils';
import { OWNER } from '../tenancy/owner-fixtures';

// Proves the delete refusals of `ConnectorRulesUtils`: a connector no project uses is deleted,
// one projects use is refused `CONNECTOR_IN_USE` naming them, and a built-in one is refused for
// being built in first.
const rules = new ConnectorRulesUtils();

// The member's Grafana connector, built in or not, and the projects that use it: what differs between
// the tests.
const grafanaOf = ({
  builtIn = false,
  usedBy = [],
}: {
  builtIn?: boolean;
  usedBy?: string[];
} = {}): ConnectorRecord => ({
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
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
  builtIn,
  status: 'unknown',
  statusMessage: null,
  checkedAt: null,
  credential: null,
  usedBy,
});

describe('ConnectorRulesUtils.deleteRefusal', () => {
  test('Given a connector of the member that no project uses, when it is deleted, then nothing refuses it', () => {
    expect(rules.deleteRefusal({ connector: grafanaOf() })).toBeNull();
  });

  test('Given a connector projects use, when it is deleted, then it is refused with the projects named', () => {
    const refusal = rules.deleteRefusal({
      connector: grafanaOf({ usedBy: ['checkout', 'payments'] }),
    });
    expect(refusal?.code).toBe('CONNECTOR_IN_USE');
    expect(refusal?.message).toBe(
      'Grafana is used by checkout, payments: choose another connector for them on Settings › Projects first',
    );
  });

  test('Given a built-in connector, when it is deleted, then it is refused for being built in first', () => {
    expect(
      rules.deleteRefusal({ connector: grafanaOf({ builtIn: true, usedBy: ['checkout'] }) })?.code,
    ).toBe('BUILT_IN_NOT_DELETABLE');
  });
});

describe('What a change tests again at once', () => {
  test.each([
    [{ url: 'https://other.example/mcp' }, true],
    [{ authScheme: 'basic' as const }, true],
    [{ authMode: 'harness' as const }, true],
    [{ harnessServerName: 'claude.ai Datadog (2)' }, true],
    [{ name: 'Sentry, renamed' }, false],
    [{ description: 'What it is for' }, false],
  ])(
    'Given the connector changed by %j, when it is saved, then it is tested again: %s',
    (change, retests) => {
      expect(rules.retestsUpdate(change)).toBe(retests);
    },
  );

  test.each([
    [{ username: 'ada@acme.example' }, true],
    [{ expiresAt: '2027-06-01' }, true],
    [{ expiresAt: null }, true],
    [{ label: 'Jira, renamed' }, false],
  ])(
    'Given the credential changed by %j, when it is saved, then it is tested again: %s',
    (change, retests) => {
      expect(rules.retestsCredentialChange(change)).toBe(retests);
    },
  );
});
