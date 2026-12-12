import type { ProjectTicketRef } from '@/features/workspace';
import { i18n } from '@/lib/i18n/i18n';
import type { EpicChoice, EpicMode } from './form/epic';
import { EPIC_HINT } from './labels';
import { isPublishedTicket } from './publishing';
import type { GroupKey } from '@/lib/i18n/keys';
import type { PlanDetailView, PlanSummaryView } from '@tillerly/contracts/plans/plans.types';

type EpicFallback = 'new' | 'none';

const epicFallbackOf = ({ createEpic }: Pick<PlanSummaryView, 'createEpic'>): EpicFallback =>
  createEpic ? 'new' : 'none';

const HEADER_EPIC: Record<EpicFallback, GroupKey<'plans', 'plan.epic'>> = {
  new: 'plan.epic.new',
  none: 'plan.epic.none',
};

// What a plan's page says and allows of its epic (CONTEXT.md, Epic) — an existing one, a new one
// created when it is published, or none: the header's words, the lock once a ticket is published,
// the field's hint and label.
//
// What the header of a plan says of it.
export const headerEpicLabelOf = (
  plan: Pick<PlanSummaryView, 'createEpic'>,
): GroupKey<'plans', 'plan.epic'> => HEADER_EPIC[epicFallbackOf(plan)];

// The epic of a plan cannot change once a ticket is published (EPIC_FIXED_BY_PUBLISHED_TICKETS).
export const epicLockedOf = ({ ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>): boolean =>
  ticketDrafts.some(isPublishedTicket);

// What the epic field says under itself: locked once a ticket is published, else what the choice
// does at publish.
export const epicHintOf = (
  locked: boolean,
  mode: EpicMode,
): GroupKey<'plans', 'epic.hint'> | GroupKey<'plans', 'epic.locked'> =>
  locked ? 'epic.locked.published' : EPIC_HINT[mode];

// What the epic field shows as chosen: an existing epic by its key and title, the others by name.
const EPIC_LABEL: Record<EpicMode, (choice: EpicChoice) => string> = {
  none: () => i18n.t('plans:epic.none'),
  new: () => i18n.t('plans:epic.new'),
  existing: ({ key, summary }) => [key, summary].filter(Boolean).join(' · '),
};

export const epicLabelOf = (choice: EpicChoice): string => EPIC_LABEL[choice.mode](choice);

// The epic is on the tracker of the plan's first repository: the project its tickets, and the epic
// created for them, are in.
export const epicTicketOf = ({
  epicKey,
  repositories,
}: Pick<PlanSummaryView, 'epicKey' | 'repositories'>): ProjectTicketRef => ({
  projectId: repositories[0]?.id ?? '',
  key: epicKey,
});
