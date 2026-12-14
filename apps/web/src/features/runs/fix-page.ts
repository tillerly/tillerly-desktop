import type { FixPage } from '@tillerly/contracts/work/stops/stops.types';
import type { GroupKey } from '@/lib/i18n/keys';
import { RUNNER_SETTINGS_PATH } from '@tillerly/contracts/runners/runners.constants';
import { ALERT_LINKS } from '@tillerly/contracts/overview/overview.constants';

// The page of Settings that fixes a session's failure (D159), and its name on the button FixIt shows
// on the session's page and on Work.
export const FIX_PATHS: Record<FixPage, string> = {
  harness: ALERT_LINKS.harness,
  runner: RUNNER_SETTINGS_PATH,
  connectors: ALERT_LINKS.connectors,
};

export const FIX_PAGE_NAMES: Record<FixPage, GroupKey<'runs', 'stop.fix'>> = {
  harness: 'stop.fix.harness',
  runner: 'stop.fix.runner',
  connectors: 'stop.fix.connectors',
};
