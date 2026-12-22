import { Injectable } from '@nestjs/common';
import { ConnectorsService } from '../connectors/connectors.service';
import { CredentialsService } from '../credentials/credentials.service';
import { HarnessUsageService } from '../harnesses/harness-usage.service';
import { HarnessesService } from '../harnesses/harnesses.service';
import { ProjectQueriesService } from '../projects/project-queries.service';
import { RunnersService } from '../runners/runners.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import { SettingsService } from '../settings/settings.service';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { ALERT_LINKS, LEVEL_ORDER } from './overview.constants';
import { AlertRulesUtils } from './utils/alert-rules.utils';
import { UsageAlertsUtils } from './utils/usage-alerts.utils';
import { WaitingReasonsUtils } from './utils/waiting-reasons.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { Alert } from './overview.types';
import type { HarnessView } from '../harnesses/harnesses.types';

// Everything the human must do for the agents to keep running, most urgent first: renew the
// expired or expiring credentials, log in the harness, unblock the waiting runs.
@Injectable()
export class AlertsService {
  constructor(
    private readonly harnesses: HarnessesService,
    private readonly usage: HarnessUsageService,
    private readonly credentials: CredentialsService,
    private readonly connectors: ConnectorsService,
    private readonly runs: RunQueriesService,
    private readonly projects: ProjectQueriesService,
    private readonly humanActions: HumanActionsService,
    private readonly settings: SettingsService,
    private readonly rules: AlertRulesUtils,
    private readonly usageAlerts: UsageAlertsUtils,
    private readonly runners: RunnersService,
    private readonly waiting: WaitingReasonsUtils,
  ) {}

  // What the viewer must know: their harness key, their credentials and their connectors (D30).
  async list(viewer: OwnerRef): Promise<Alert[]> {
    const harness = await this.harnesses.selectedView(viewer);
    const alerts = [
      await this.harnessAlerts(viewer, harness),
      await this.credentialAlerts(viewer, harness),
      await this.connectorAlerts(viewer),
      await this.waitingAlerts(viewer),
      await this.workAlerts(viewer),
    ].flat();
    return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  }

  // Why the viewer's queued runs wait, a wait for their Runner said by its state now: the alert
  // and the sidebar change together, at the first reading after the Runner's window of connecting; and
  // the ones their pause holds, in an alert that ends it.
  private async waitingAlerts(viewer: OwnerRef): Promise<Alert[]> {
    const [waiting, live] = await Promise.all([
      this.runs.waitingReasons(viewer),
      this.runners.waitOf(viewer),
    ]);
    return this.rules
      .runAlerts(this.waiting.reasonsOf(waiting, live))
      .concat(this.rules.pauseAlerts(this.waiting.pausedCountOf(waiting, live)));
  }

  // No harness, a harness that is not ready — as the Harness page says it, from the Runner's report,
  // the API key and the default model — or a plan limit near its end. The usage is the last reading
  // the Runner sent, every 5 minutes; none with an API key: an alert never starts the CLI.
  private async harnessAlerts(viewer: OwnerRef, harness: HarnessView | null): Promise<Alert[]> {
    if (!harness) {
      return [
        {
          level: 'error',
          title: 'No harness',
          message: 'Choose the harness the agents run on',
          link: ALERT_LINKS.harness,
          action: null,
        },
      ];
    }
    if (harness.configuration.status === 'error') {
      return [
        {
          level: 'error',
          title: `${harness.name} is not ready`,
          message: harness.configuration.statusMessage ?? 'Check it on the Harness page',
          link: ALERT_LINKS.harness,
          action: null,
        },
      ];
    }
    const { windows } = await this.usage.get(harness.id, viewer);
    return this.usageAlerts.alertsOf({ harnessName: harness.name, windows }).map((alert) => ({
      level: alert.level,
      title: alert.title,
      message: alert.message,
      link: ALERT_LINKS.harness,
      action: null,
    }));
  }

  // A harness's key only while its sessions use it (harnessKeyInUse).
  private async credentialAlerts(viewer: OwnerRef, harness: HarnessView | null): Promise<Alert[]> {
    const now = new Date();
    const keyInUse = this.rules.harnessKeyInUse(harness);
    return (await this.credentials.withOwners(viewer)).flatMap((owned) =>
      this.rules.credentialAlerts({ owned, now, keyInUse }),
    );
  }

  private async connectorAlerts(viewer: OwnerRef): Promise<Alert[]> {
    return (await this.connectors.list(viewer)).flatMap((connector) =>
      this.rules.connectorAlerts(connector),
    );
  }

  private async workAlerts(viewer: OwnerRef): Promise<Alert[]> {
    const [openHumanActions, enabledProjects, workspace] = await Promise.all([
      this.humanActions.countOpen(viewer),
      this.projects.countEnabled(viewer),
      this.settings.getWorkspace(viewer),
    ]);
    return this.rules.workAlerts({ workspace, enabledProjects, openHumanActions });
  }
}
