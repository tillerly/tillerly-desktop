import type { ReactNode } from 'react';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Spinner } from '@tillerly/ui/atoms/spinner';
import { StatusGlyph } from './StatusGlyph';
import { BADGE_VARIANT, TONE_GLYPH, TONE_PILL, type Tone } from './status-tones';

interface StatusBadgeProps {
  tone?: Tone;
  // An agent is working on it now: the spinner takes the place of the glyph.
  live?: boolean;
  children: ReactNode;
}

const BadgeMarker = ({ tone, live }: { tone: Tone; live: boolean }) => {
  if (live) {
    return <Spinner data-icon="inline-start" />;
  }
  const glyph = TONE_GLYPH[tone];
  if (!glyph) {
    return null;
  }
  return <StatusGlyph state={glyph} />;
};

// The badge of a state. Its words come from the feature's label table; the glyph is never the only signal.
export const StatusBadge = ({ tone = 'neutral', live = false, children }: StatusBadgeProps) => (
  <Badge variant={BADGE_VARIANT[tone]} data-tone={tone} className={TONE_PILL[tone] ?? undefined}>
    <BadgeMarker tone={tone} live={live} />
    {children}
  </Badge>
);
