import type { HumanActionsQuery } from '@tillerly/contracts/work/human-actions/human-actions.types';

// Whose open human actions: an actor's slot, or every one.
export type OpenHumanActionsFilter = Pick<HumanActionsQuery, 'actorType' | 'slot'>;
