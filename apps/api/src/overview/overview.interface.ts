import type { OwnedCredential } from '../credentials/credentials.interface';
import type { HarnessUsageWindow } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { WorkspaceSettings } from '../settings/settings.types';

export interface UsageAlert {
  level: 'error' | 'warning';
  title: string;
  message: string;
}

export interface UsageAlertsInput {
  harnessName: string;
  windows: HarnessUsageWindow[];
}

export interface CredentialAlertFacts {
  owned: OwnedCredential;
  now: Date;
  // The harness whose API key its sessions use: the one chosen, while its sign-in is the API key.
  keyInUse: string | null;
}

export interface WorkAlertFacts {
  workspace: WorkspaceSettings;
  enabledProjects: number;
  openHumanActions: number;
}

// A reason a session waits, as the alert says it, and the page its Fix it opens: the machine's for a
// wait the machine's state says, Settings for any other (WAIT_LINKS).
export interface WaitingAlertReason {
  reason: string;
  link: string;
}
