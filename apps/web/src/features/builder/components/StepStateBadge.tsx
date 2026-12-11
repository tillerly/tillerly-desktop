import type { BuilderStepState } from '@tillerly/contracts/builder/builder.types';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { STEP_STATE } from '../labels';

export const StepStateBadge = ({ state }: { state: BuilderStepState }) => (
  <LabelledBadge ns="builder" badge={STEP_STATE[state]} />
);
