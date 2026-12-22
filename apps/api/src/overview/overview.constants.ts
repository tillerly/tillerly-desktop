import { RUNNER_SETTINGS_PATH } from '../runners/runners.constants';
import type { HarnessAuthMode } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { AlertLevel } from './overview.types';

// Whether a harness's sessions use its stored API key, by the way it signs in: with the account's
// login, the key stays stored, used by nothing.
export const KEY_IN_USE: Record<HarnessAuthMode, boolean> = { account: false, api_key: true };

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

// Where a waiting session's Fix it goes, by whether its machine's state says its wait (D150): the
// machine's page for a machine offline, connecting or never paired; Settings for any other wait,
// whose sentence says where its cause is.
export const WAIT_LINKS: Readonly<Record<`${boolean}`, string>> = {
  true: ALERT_LINKS.machine,
  false: ALERT_LINKS.settings,
};
