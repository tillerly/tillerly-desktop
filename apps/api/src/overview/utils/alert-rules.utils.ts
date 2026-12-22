import { Injectable } from '@nestjs/common';
import { CredentialExpiryUtils } from '../../credentials/utils/credential-expiry.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ALERT_LINKS, KEY_IN_USE } from '../overview.constants';
import type {
  CredentialAlertFacts,
  WaitingAlertReason,
  WorkAlertFacts,
} from '../overview.interface';
import type { ConnectorView } from '../../connectors/connectors.types';
import type { HarnessView } from '../../harnesses/harnesses.types';
import type { Alert } from '../overview.types';

// What the human must do for the agents to keep running, from the facts each alert reads.
@Injectable()
export class AlertRulesUtils {
  constructor(
    private readonly expiry: CredentialExpiryUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // The harness whose API key its sessions use: the one chosen, while it signs in with its key.
  harnessKeyInUse(harness: HarnessView | null): string | null {
    return harness && KEY_IN_USE[harness.configuration.authMode] ? harness.id : null;
  }

  // An expired credential says only that; otherwise a refusal and a near expiry both show. Its Fix
  // it is its connector's own panel; one owned by no connector is a harness's (a credential has exactly
  // one owner, credentials_of_one_owner), fixed on the Harness page — and said only while its
  // sessions use it: kept with the account's login, it stops nothing.
  credentialAlerts(facts: CredentialAlertFacts): Alert[] {
    return this.inUse(facts) ? this.alertsOfCredential(facts) : [];
  }

  // A connector's credential, or the harness's key its sessions use.
  private inUse({ owned, keyInUse }: CredentialAlertFacts): boolean {
    return owned.harnessId === null || owned.harnessId === keyInUse;
  }

  private alertsOfCredential({ owned, now }: CredentialAlertFacts): Alert[] {
    const { credential, connectorId, connectorName, harnessName } = owned;
    const owner = connectorName ?? harnessName ?? 'A';
    const link = connectorId === null ? ALERT_LINKS.harness : this.connectorLinkOf(connectorId);
    const expiry = this.expiry.of({ expiresAt: credential.expiresAt, now });
    const day = credential.expiresAt ? this.expiry.formatDay(credential.expiresAt) : '';
    if (expiry.state === 'expired') {
      return [
        {
          level: 'error',
          title: `${owner} credential expired`,
          message: `It expired on ${day}: create a new token and save it here`,
          link,
          action: null,
        },
      ];
    }
    const days = this.expiry.daysLeftWords(expiry.daysLeft ?? 0);
    return this.optional
      .itemsWhen<Alert>(credential.status === 'error', [
        {
          level: 'error',
          title: `${owner} credential refused`,
          message: credential.statusMessage ?? 'Renew it',
          link,
          action: null,
        },
      ])
      .concat(
        this.optional.itemsWhen<Alert>(expiry.state === 'expiring', [
          {
            level: 'warning',
            title: `${owner} credential expires ${days}`,
            message: `It expires on ${day}: renew it before then, or the agents stop`,
            link,
            action: null,
          },
        ]),
      );
  }

  // A connector the agents use that is not connected, or whose check failed for another reason
  // than its credential (which has its own alert).
  connectorAlerts(connector: ConnectorView): Alert[] {
    if (connector.usedBy.length === 0) {
      return [];
    }
    if (connector.authMode === 'credential' && !connector.credential) {
      return [
        {
          level: 'warning',
          title: `${connector.name} not connected`,
          message: 'The agents need it: add its credential',
          link: this.connectorLinkOf(connector.id),
          action: null,
        },
      ];
    }
    if (connector.status === 'error' && connector.credential?.status !== 'error') {
      return [
        {
          level: 'warning',
          title: `${connector.name} has a problem`,
          message: connector.statusMessage ?? 'Check it',
          link: this.connectorLinkOf(connector.id),
          action: null,
        },
      ];
    }
    return [];
  }

  // A connector's own panel on Settings › Connectors, where its alert is fixed.
  private connectorLinkOf(connectorId: string): string {
    return `${ALERT_LINKS.connectors}/${connectorId}`;
  }

  // One alert per reason the queued runs wait for, its Fix it the page of its cause (WAIT_LINKS).
  runAlerts(reasons: readonly WaitingAlertReason[]): Alert[] {
    const links = new Map(reasons.map(({ reason, link }) => [reason, link]));
    return Array.from(links).map(([reason, link]) => {
      const count = reasons.filter((candidate) => candidate.reason === reason).length;
      return {
        level: 'error',
        title: count === 1 ? '1 session waiting' : `${count} sessions waiting`,
        message: reason,
        link,
        action: null,
      };
    });
  }

  // The sessions the person's pause holds (D204): said by the pause, with Resume on its row; nothing
  // while none waits, the sidebar saying the pause by itself.
  pauseAlerts(waiting: number): Alert[] {
    const sessions = waiting === 1 ? '1 session waits' : `${waiting} sessions wait`;
    return this.optional.itemsWhen<Alert>(waiting > 0, [
      {
        level: 'warning',
        title: 'Your machine is paused',
        message: `${sessions} until you resume it`,
        link: ALERT_LINKS.machine,
        action: 'resume',
      },
    ]);
  }

  // What the first start lacks — the folder, only for who lists their projects from one; then a project
  // enabled, wherever they come from — and what waits for the human.
  workAlerts(facts: WorkAlertFacts): Alert[] {
    return this.setupAlerts(facts).concat(
      this.optional.itemsWhen<Alert>(facts.openHumanActions > 0, [
        {
          level: 'info',
          title: `${facts.openHumanActions} items need you`,
          message: 'Pull requests to open, comments to answer, decisions to take',
          link: ALERT_LINKS.work,
          action: null,
        },
      ]),
    );
  }

  // The first of what the first start lacks: the folder, then a project enabled; nothing once both are
  // there.
  private setupAlerts({ workspace, enabledProjects }: WorkAlertFacts): Alert[] {
    const folderMissing = workspace.projectsSource === 'folder' && !workspace.reposRoot;
    return this.optional
      .itemsWhen<Alert>(folderMissing, [
        {
          level: 'info',
          title: 'No repositories folder',
          message: 'Set the folder that holds your repositories',
          link: ALERT_LINKS.projects,
          action: null,
        },
      ])
      .concat(
        this.optional.itemsWhen<Alert>(!folderMissing && enabledProjects === 0, [
          {
            level: 'info',
            title: 'No project enabled',
            message: 'Choose the repositories the agents work on',
            link: ALERT_LINKS.projects,
            action: null,
          },
        ]),
      );
  }
}
