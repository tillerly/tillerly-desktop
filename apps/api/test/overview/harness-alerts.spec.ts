import { describe, expect, test } from 'vitest';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { CredentialExpiryUtils } from '../../src/credentials/utils/credential-expiry.utils';
import type { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import { AlertsService } from '../../src/overview/alerts.service';
import { ALERT_LINKS } from '../../src/overview/overview.constants';
import { AlertRulesUtils } from '../../src/overview/utils/alert-rules.utils';
import { UsageAlertsUtils } from '../../src/overview/utils/usage-alerts.utils';
import { WaitingReasonsUtils } from '../../src/overview/utils/waiting-reasons.utils';
import type { RunnersService } from '../../src/runners/runners.service';
import type { ProjectQueriesService } from '../../src/projects/project-queries.service';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import type { SettingsService } from '../../src/settings/settings.service';
import type { HumanActionsService } from '../../src/work/human-actions/human-actions.service';
import { OWNER } from '../tenancy/owner-fixtures';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { HarnessUsageView, HarnessView } from '../../src/harnesses/harnesses.types';
import type { OwnedCredential } from '../../src/credentials/credentials.interface';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';

// AlertsService's alerts of the harness, as the Harness page shows it: one the readiness refuses
// for what the API judges though its Runner reported it ready, a usage limit near its end — none
// with an API key —, no harness chosen, and its API key refused said only while it signs in with it.

// The alerts of a member with nothing else to do, whose harness the Harness page shows as given, and
// whose usage view is the one given.
const harnessAlertsOf = async (
  harness: HarnessView | null,
  usage: Partial<HarnessUsageView> = {},
  credentials: OwnedCredential[] = [],
) => {
  const alerts = new AlertsService(
    { selectedView: () => Promise.resolve(harness) } as unknown as HarnessesService,
    {
      get: () => Promise.resolve({ windows: [], ...usage }),
    } as unknown as HarnessUsageService,
    { withOwners: () => Promise.resolve(credentials) } as unknown as CredentialsService,
    { list: () => Promise.resolve([]) } as unknown as ConnectorsService,
    { waitingReasons: () => Promise.resolve([]) } as unknown as RunQueriesService,
    { countEnabled: () => Promise.resolve(1) } as unknown as ProjectQueriesService,
    { countOpen: () => Promise.resolve(0) } as unknown as HumanActionsService,
    {
      getWorkspace: () => Promise.resolve({ reposRoot: '/repos', projectsSource: 'folder' }),
    } as unknown as SettingsService,
    new AlertRulesUtils(new CredentialExpiryUtils(new DateFormatUtils()), new OptionalUtils()),
    new UsageAlertsUtils(),
    { waitOf: () => Promise.resolve(null) } as unknown as RunnersService,
    new WaitingReasonsUtils(new OptionalUtils()),
  );
  return (await alerts.list(OWNER)).filter((alert) => alert.link === ALERT_LINKS.harness);
};

const claude = (status: HarnessView['configuration']['status'], statusMessage: string | null) =>
  ({
    id: 'harness-1',
    name: 'Claude Code',
    configuration: { status, statusMessage },
  }) as HarnessView;

// Claude Code ready, signing in the way given.
const signingInWith = (authMode: HarnessAuthMode) =>
  ({
    id: 'harness-1',
    name: 'Claude Code',
    configuration: { status: 'ok', statusMessage: 'Ready', authMode },
  }) as HarnessView;

// Claude Code's API key, refused at its last test.
const REFUSED_KEY: OwnedCredential = {
  credential: {
    id: 'cred-key',
    label: 'Anthropic API key',
    username: null,
    hint: '••••abcd',
    expiresAt: null,
    status: 'error',
    statusMessage: 'Anthropic refused the key (401)',
    validatedAt: null,
    updatedAt: new Date('2026-12-01T00:00:00Z'),
  },
  connectorId: null,
  connectorName: null,
  harnessId: 'harness-1',
  harnessName: 'Claude Code',
};

describe('AlertsService: the harness, as the Harness page shows it', () => {
  test.each([
    { authMode: 'api_key' as const, said: ['Claude Code credential refused'] },
    { authMode: 'account' as const, said: [] },
  ])(
    'Given Claude Code’s API key refused and its sign-in by $authMode, when the alerts are read, then they say $said',
    async ({ authMode, said }) => {
      const alerts = await harnessAlertsOf(signingInWith(authMode), {}, [REFUSED_KEY]);

      expect(alerts.map((alert) => alert.title)).toEqual(said);
    },
  );

  test('Given a harness the readiness refuses for what the API judges — no API key — though its Runner reported it ready, when the alerts are read, then it is not ready, saying why', async () => {
    expect(
      await harnessAlertsOf(claude('error', 'No API key: add one, or switch to the account login')),
    ).toEqual([
      {
        level: 'error',
        title: 'Claude Code is not ready',
        message: 'No API key: add one, or switch to the account login',
        link: ALERT_LINKS.harness,
        action: null,
      },
    ]);
  });

  test('Given a ready harness, when its usage view has a limit near its end, then it is an alert; with an API key the view has none, and nothing is said', async () => {
    const near = await harnessAlertsOf(claude('ok', 'Ready'), {
      windows: [{ label: 'Current week', percent: 95, resets: 'Oct 12' }],
    });
    const keyed = await harnessAlertsOf(claude('ok', 'Ready'), { state: 'api_key', windows: [] });

    expect(near).toHaveLength(1);
    expect(keyed).toEqual([]);
  });

  test('Given no harness, when the alerts are read, then the member is told to choose one', async () => {
    expect(await harnessAlertsOf(null)).toMatchObject([{ title: 'No harness' }]);
  });
});
