import type { Alert } from '@tillerly/contracts/overview/overview.types';
import { ALERT_GLYPH } from '@/features/overview';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// The glyph beside a section of Settings that holds what blocks the agents (D138): the most severe
// alert whose **Fix it** leads there — the API answers them most severe first —, or none. Alerts not
// read yet, or not readable, mark nothing: the banner says nothing either.
export const sectionMarkOf = (
  alerts: readonly Alert[] | undefined,
  to: string,
): GlyphState | null => {
  const alert = alerts?.find((candidate) => candidate.link === to);
  return alert === undefined ? null : ALERT_GLYPH[alert.level];
};
