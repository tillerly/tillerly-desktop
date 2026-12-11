import type { PlanSummaryView } from '@tillerly/contracts/plans/plans.types';
import { dollar } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';

// What the header of a plan's page says beside its title: what the planner cost. Its
// repositories are the chips under the title.
export const planMetaOf = ({ planningCostUsd }: Pick<PlanSummaryView, 'planningCostUsd'>): string =>
  i18n.t('plans:plan.meta', { planning: dollar(planningCostUsd) });
