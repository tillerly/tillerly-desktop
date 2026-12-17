import { Injectable } from '@nestjs/common';
import { CredentialExpiryUtils } from '../../credentials/utils/credential-expiry.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ALERT_LINKS } from '../overview.constants';
import type { CredentialAlertFacts, WorkAlertFacts } from '../overview.interface';
import type { ConnectorView } from '../../connectors/connectors.types';
import type { Alert } from '../overview.types';

// What the human must do for the agents to keep running, from the facts each alert reads.
@Injectable()
export class AlertRulesUtils {
  constructor(
    private readonly expiry: CredentialExpiryUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // An expired credential says only that; otherwise a refusal and a near expiry both show.
  credentialAlerts({ owned, now }: CredentialAlertFacts): Alert[] {
    const { credential, connectorName, harnessName } = owned;
    const owner = connectorName ?? harnessName ?? 'A';
    const link = harnessName ? ALERT_LINKS.harness : ALERT_LINKS.connectors;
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
    const days = expiry.daysLeft === 1 ? '1 day' : `${expiry.daysLeft} days`;
    return [
      ...this.optional.itemsWhen(credential.status === 'error', [
        {
          level: 'error' as const,
          title: `${owner} credential refused`,
          message: credential.statusMessage ?? 'Renew it',
          link,
          action: null,
        },
      ]),
      ...this.optional.itemsWhen(expiry.state === 'expiring', [
        {
          level: 'warning' as const,
          title: `${owner} credential expires in ${days}`,
          message: `It expires on ${day}: renew it before then, or the agents stop`,
          link,
          action: null,
        },
      ]),
    ];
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
          link: ALERT_LINKS.connectors,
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
          link: ALERT_LINKS.connectors,
          action: null,
        },
      ];
    }
    return [];
  }

  // One alert per reason the queued runs wait for.
  runAlerts(reasons: string[]): Alert[] {
    return [...new Set(reasons)].map((reason) => {
      const count = reasons.filter((candidate) => candidate === reason).length;
      return {
        level: 'error',
        title: count === 1 ? '1 session waiting' : `${count} sessions waiting`,
        message: reason,
        link: ALERT_LINKS.settings,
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
  workAlerts({ workspace, enabledProjects, openHumanActions }: WorkAlertFacts): Alert[] {
    const folderMissing = workspace.projectsSource === 'folder' && !workspace.reposRoot;
    const setup: Alert[] = folderMissing
      ? [
          {
            level: 'info',
            title: 'No repositories folder',
            message: 'Set the folder that holds your repositories',
            link: ALERT_LINKS.projects,
            action: null,
          },
        ]
      : enabledProjects === 0
        ? [
            {
              level: 'info',
              title: 'No project enabled',
              message: 'Choose the repositories the agents work on',
              link: ALERT_LINKS.projects,
              action: null,
            },
          ]
        : [];
    const waiting: Alert[] =
      openHumanActions > 0
        ? [
            {
              level: 'info',
              title: `${openHumanActions} items need you`,
              message: 'Pull requests to open, comments to answer, decisions to take',
              link: ALERT_LINKS.work,
              action: null,
            },
          ]
        : [];
    return [...setup, ...waiting];
  }
}
