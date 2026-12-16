import { RUNNER_SETTINGS_PATH } from '../runners/runners.constants';
import type { AlertLevel } from './overview.types';

// Most urgent first.
export const LEVEL_ORDER: Record<AlertLevel, number> = { error: 0, warning: 1, info: 2 };

// From this share of a limit of the plan, the dashboard warns: the agents use the same account.
export const USAGE_WARNING_PERCENT = 90;

// The pages where each alert is fixed: the configuration is under Settings.
export const ALERT_LINKS = {
  harness: '/settings/harness',
  connectors: '/settings/connectors',
  // Settings opens on its Projects; a waiting run says itself where its cause is.
  settings: '/settings',
  projects: '/settings/projects',
  work: '/work',
  // The person's machine: where its sessions are paused and resumed (D204).
  machine: RUNNER_SETTINGS_PATH,
} as const;
