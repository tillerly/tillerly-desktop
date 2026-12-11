import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@tillerly/ui/atoms/tabs';
import {
  PLAN_TABS,
  planTabOf,
  TAB_COUNT,
  TAB_LABEL,
  TAB_PARAM,
  withTab,
  type PlanTab,
} from '../plan-tabs';
import { PlanDetails } from './PlanDetails';
import { PlanDocs } from './PlanDocs';
import { TicketDrafts } from './TicketDrafts';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// What each tab shows.
const TAB_CONTENT: Record<PlanTab, ComponentType<{ plan: PlanDetailView }>> = {
  tickets: TicketDrafts,
  docs: PlanDocs,
  details: PlanDetails,
};

// How many a tab holds, beside its label, lighter; nothing for Details.
const TabCount = ({ value }: { value: number | null }) => {
  if (value === null) {
    return null;
  }
  return <span className="text-text-3">{value}</span>;
};

// The detail pane's tabs: the tickets, the docs and the plan, the one open in the URL. Every
// tab stays mounted and only the selected one is shown, so an edit not saved yet survives a look at
// another tab (Radix unmounts an inactive tab, and its forms' state with it).
export const PlanTabs = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const [params, setParams] = useSearchParams();
  return (
    <Tabs
      value={planTabOf(params.get(TAB_PARAM))}
      onValueChange={(tab) => setParams(withTab(params, planTabOf(tab)), { replace: true })}
      className="min-h-0 flex-1 gap-0"
    >
      <TabsList variant="line" className="w-full justify-start border-b px-4">
        {PLAN_TABS.map((tab) => (
          <TabsTrigger key={tab} value={tab} className="flex-none gap-1.5">
            {t(TAB_LABEL[tab])}
            <TabCount value={TAB_COUNT[tab](plan)} />
          </TabsTrigger>
        ))}
      </TabsList>
      {PLAN_TABS.map((tab) => {
        const Content = TAB_CONTENT[tab];
        return (
          <TabsContent
            key={tab}
            value={tab}
            forceMount
            className="min-h-0 overflow-y-auto p-4 data-[state=inactive]:hidden"
          >
            <Content plan={plan} />
          </TabsContent>
        );
      })}
    </Tabs>
  );
};
