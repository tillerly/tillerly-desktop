import { describe, expect, test } from 'vitest';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { ConnectorView } from '../../src/connectors/connectors.types';
import type { CredentialRecord } from '../../src/credentials/credentials.interface';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import { ALERT_LINKS } from '../../src/overview/overview.constants';
import { AlertRulesUtils } from '../../src/overview/utils/alert-rules.utils';

// `AlertRulesUtils`' alerts of a credential and of a connector: a near expiry said in whole days —
// "today" on its last day —, and each one's Fix it the connector's own panel, which the dashboard
// hides there, for a credential, for a connector not connected and for one with a problem; a
// credential owned by no connector, a harness's, the Harness page, and said only while its sessions use
// it (`harnessKeyInUse`): the harness chosen, signing in with its API key.
const expiry = new CredentialExpiryUtils(new DateFormatUtils());
const rules = new AlertRulesUtils(expiry, new OptionalUtils());

// A credential valid to the end of the day given, tested and accepted.
const credentialTo = (day: string): CredentialRecord => ({
  id: 'cred-1',
  label: 'Jira token',
  username: 'ada@acme.test',
  hint: '••••9c9a',
  expiresAt: expiry.endOfDay(day),
  status: 'ok',
  statusMessage: null,
  validatedAt: null,
  updatedAt: new Date('2026-12-01T00:00:00Z'),
});

const jiraCredential = (day: string, now: string) =>
  rules.credentialAlerts({
    owned: {
      credential: credentialTo(day),
      connectorId: 'conn-jira',
      connectorName: 'Jira',
      harnessId: null,
      harnessName: null,
    },
    now: new Date(now),
    keyInUse: null,
  });

describe('AlertRulesUtils.credentialAlerts', () => {
  test('Given a credential valid to the end of 25 Dec, on the morning of 18 Dec, when its alerts are read, then it expires in 7 days, its Fix it its connector’s panel', () => {
    expect(jiraCredential('2026-12-25', '2026-12-18T10:23:00Z')).toEqual([
      {
        level: 'warning',
        title: 'Jira credential expires in 7 days',
        message: 'It expires on 25 Dec 2026: renew it before then, or the agents stop',
        link: `${ALERT_LINKS.connectors}/conn-jira`,
        action: null,
      },
    ]);
  });

  test('Given its last valid day, when its alerts are read, then it expires today', () => {
    expect(
      jiraCredential('2026-12-25', '2026-12-25T10:00:00Z').map((alert) => alert.title),
    ).toEqual(['Jira credential expires today']);
  });

  // A harness's API key expired, read with the key its sessions use.
  const harnessKeyAlerts = (keyInUse: string | null) =>
    rules.credentialAlerts({
      owned: {
        credential: credentialTo('2026-12-01'),
        connectorId: null,
        connectorName: null,
        harnessId: 'harness-claude',
        harnessName: 'Claude Code',
      },
      now: new Date('2026-12-18T10:00:00Z'),
      keyInUse,
    });

  test('Given a harness’s credential expired, its sessions using it, when its alerts are read, then its Fix it is the Harness page', () => {
    expect(harnessKeyAlerts('harness-claude').map((alert) => alert.link)).toEqual([
      ALERT_LINKS.harness,
    ]);
  });

  test('Given a harness’s credential expired, its harness signing in with the account, when its alerts are read, then none: the key kept stops nothing', () => {
    expect(harnessKeyAlerts(null)).toEqual([]);
  });
});

// A connector of the catalogue a project uses, in the state given, with no credential stored.
const usedConnector = ({
  id,
  name,
  authMode,
  status,
  statusMessage,
}: Pick<
  ConnectorView,
  'id' | 'name' | 'authMode' | 'status' | 'statusMessage'
>): ConnectorView => ({
  id,
  key: id,
  name,
  description: '',
  kind: 'api',
  authMode,
  authScheme: 'bearer',
  url: null,
  harnessServerName: null,
  tracker: null,
  roles: [],
  siteUrl: null,
  builtIn: true,
  status,
  statusMessage,
  checkedAt: null,
  serverName: null,
  credential: null,
  usedBy: ['shop'],
  guidance: { credentialHelp: null, harnessHelp: null, apiUrlExample: null, ticketsKey: null },
  group: 'code_host',
});

describe('AlertRulesUtils.connectorAlerts', () => {
  test('Given a connector the agents use with no credential, when its alerts are read, then its Fix it is its own panel', () => {
    const connector = usedConnector({
      id: 'conn-github',
      name: 'GitHub',
      authMode: 'credential',
      status: 'unknown',
      statusMessage: null,
    });

    expect(rules.connectorAlerts(connector).map((alert) => alert.link)).toEqual([
      `${ALERT_LINKS.connectors}/conn-github`,
    ]);
  });

  test('Given a connector the agents use, authorized in the harness, whose check failed, when its alerts are read, then it has a problem, its Fix it its own panel', () => {
    const connector = usedConnector({
      id: 'conn-sentry',
      name: 'Sentry',
      authMode: 'harness',
      status: 'error',
      statusMessage: 'The server did not answer',
    });

    expect(rules.connectorAlerts(connector)).toEqual([
      {
        level: 'warning',
        title: 'Sentry has a problem',
        message: 'The server did not answer',
        link: `${ALERT_LINKS.connectors}/conn-sentry`,
        action: null,
      },
    ]);
  });
});
