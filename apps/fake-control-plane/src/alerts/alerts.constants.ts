import { ALERT_LINKS } from '@tillerly/contracts/overview/overview.constants';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

// What the banner of the example says, most urgent first (LEVEL_ORDER): a connector whose credential
// a vendor refused, and a plan usage near its limit.
export const EXAMPLE_ALERTS: readonly Alert[] = [
  {
    level: 'warning',
    title: 'Jira refused its credential',
    message: 'Paste a new API token on the Connectors page',
    link: ALERT_LINKS.connectors,
  },
  {
    level: 'info',
    title: 'Plan usage at 91%',
    message: 'The sessions wait once the plan usage is spent',
    link: ALERT_LINKS.harness,
  },
];
