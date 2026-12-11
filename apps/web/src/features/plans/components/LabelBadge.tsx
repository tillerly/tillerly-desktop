import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';

// A badge whose word is fixed: a draft, a changed ticket, a term on the domain page.
export const LabelBadge = ({ badge }: { badge: ToneLabel<'plans'> }) => (
  <LabelledBadge ns="plans" badge={badge} />
);
