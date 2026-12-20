import type { Alert, AlertLevel } from '@tillerly/contracts/overview/overview.types';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import { pagePathOf } from '@/lib/pages/tenant-paths';

// Which alerts the dashboard shows, and how: what blocks the agents, an alert's key, and its
// level's glyph (D139).
//
// The banner and the marks of Settings show only what blocks the agents: never an `info`.
export const urgentAlertsOf = (alerts: readonly Alert[]): Alert[] =>
  alerts.filter((alert) => alert.level !== 'info');

// An alert's Fix it leads to the page where it is fixed: none while that page is the one shown — a
// connector's own panel, for its alert —, where it would lead nowhere.
export const leadsElsewhere = (link: string, pathname: string): boolean =>
  pagePathOf(pathname) !== link;

// Two alerts of one page can share a title: the message tells them apart.
export const alertKeyOf = (alert: Alert): string => `${alert.title}-${alert.message}`;

// The glyph of an alert's level (D139): what stops the agents is a problem, the red square; what will
// soon, a credential expiring, waits for the member, the solid dot. The banner shows no `info`.
export const ALERT_GLYPH: Record<AlertLevel, GlyphState> = {
  error: 'failed',
  warning: 'needs-you',
  info: 'waiting',
};
