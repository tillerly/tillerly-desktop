import type { ExpiryState } from '@tillerly/contracts/credentials/credentials.types';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { EXPIRY } from '../labels';

interface ExpiryBadgeProps {
  state: ExpiryState;
  daysLeft: number | null;
}

// When a stored credential expires: the days left are a plural, and only an expiring or valid
// credential has them.
export const ExpiryBadge = ({ state, daysLeft }: ExpiryBadgeProps) => (
  <LabelledBadge ns="credentials" badge={EXPIRY[state]} values={{ count: daysLeft ?? 0 }} />
);
