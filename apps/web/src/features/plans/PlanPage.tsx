import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { ColleaguePlanNotice } from './components/ColleaguePlanNotice';
import { PlanChat } from './components/PlanChat';
import { PlanFoot } from './components/PlanFoot';
import { PlanHeader } from './components/PlanHeader';
import { PlanRepositoryChips } from './components/PlanRepositoryChips';
import { PlanTabs } from './components/PlanTabs';
import { usePlan } from './queries';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The sizes the member gave the panes of a plan's page, kept in the browser (D143).
const PANES_ID = 'plan';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('plans');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('plan.details')}
    </Button>
  );
};

// A plan's page in its panes: the conversation in the main pane, the drafts and Publish beside
// it from 1,100 px, in a sheet under it.
const PlanScreen = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('plan.details')}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={
        <div className="flex h-full min-h-0 flex-col">
          <PlanTabs plan={plan} />
          <PlanFoot plan={plan} />
        </div>
      }
      main={
        <div className="flex h-full min-h-0 flex-col">
          <PlanHeader
            plan={plan}
            details={wide ? null : <DetailsButton onOpen={() => setDetailsOpen(true)} />}
          />
          <PlanRepositoryChips plan={plan} />
          <div className="shrink-0 px-6 pt-4 empty:hidden">
            <ColleaguePlanNotice plan={plan} />
          </div>
          <PlanChat plan={plan} />
        </div>
      }
    />
  );
};

// A plan's page (/plans/:id): what the planner asks and has drafted, and Publish. The title is
// the plan's: the page waits for it. Drawn again for each plan: what is typed in one — a message, its
// title, a draft's form — is never left in the next, nor sent to it.
export const PlanPage = ({ id }: { id: string }) => {
  const plan = usePlan(id);
  return <PanesAsync query={plan}>{(data) => <PlanScreen key={data.id} plan={data} />}</PanesAsync>;
};
