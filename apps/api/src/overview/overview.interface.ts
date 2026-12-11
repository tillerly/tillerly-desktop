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
}

export interface WorkAlertFacts {
  workspace: WorkspaceSettings;
  enabledProjects: number;
  openHumanActions: number;
}
