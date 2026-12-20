import type { Alert } from '@tillerly/contracts/overview/overview.types';
import { ALERT_GLYPH } from '@/features/overview';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// Whether an alert's **Fix it** leads into a section: to the section itself, or to a page of it — a
// connector's own panel is a page of Connectors.
const leadsInto = (link: string, to: string): boolean => link === to || link.startsWith(`${to}/`);

// The glyph beside a section of Settings that holds what blocks the agents (D138): the most severe
// alert whose **Fix it** leads there — the API answers them most severe first —, or none. Alerts not
// read yet, or not readable, mark nothing: the banner says nothing either.
export const sectionMarkOf = (
  alerts: readonly Alert[] | undefined,
  to: string,
): GlyphState | null => {
  const alert = alerts?.find((candidate) => leadsInto(candidate.link, to));
  return alert === undefined ? null : ALERT_GLYPH[alert.level];
};
