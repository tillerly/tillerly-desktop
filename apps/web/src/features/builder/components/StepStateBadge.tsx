import type { BuilderStepViewState } from '@tillerly/contracts/builder/builder.types';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { STEP_STATE } from '../labels';

// The badge of a Step's state, in its tone and the Builder's words.
export const StepStateBadge = ({ state }: { state: BuilderStepViewState }) => (
  <LabelledBadge ns="builder" badge={STEP_STATE[state]} />
);
