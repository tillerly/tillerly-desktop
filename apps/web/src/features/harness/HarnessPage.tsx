import { PanelRightIcon } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TicketsAtOnceRow } from '@/features/actors';
import { CostSummary } from '@/features/runs';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { AccountRow } from './components/AccountRow';
import { HarnessRow } from './components/HarnessRow';
import { ModelsRow } from './components/ModelsRow';
import { PlanUsage } from './components/PlanUsage';
import { selectedHarnessOf } from './harness-card';
import { useHarnesses } from './queries';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The sizes the member gave the panes of Harness, kept in the browser (D143).
const PANES_ID = 'harness';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('harness');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

// The rows of the harness in use, keyed by it: another one selected starts them again.
const SelectedRows = ({ harness }: { harness: HarnessView | undefined }) => {
  if (harness === undefined) {
    return null;
  }
  return (
    <Fragment key={harness.id}>
      <AccountRow harness={harness} />
      <ModelsRow harness={harness} />
    </Fragment>
  );
};

// The plan usage of the harness in use, in the detail pane.
const SelectedUsage = ({ harness }: { harness: HarnessView | undefined }) => {
  if (harness === undefined) {
    return null;
  }
  return <PlanUsage key={harness.id} harness={harness} />;
};

// Settings › Harness: what the member's agents run with, in setting rows saved as they change
// — the harness and its readiness, its account, its models, the tickets worked at once —; beside
// them, what it uses of the plan and what the agents cost, a sheet on a narrow window.
export const HarnessPage = () => {
  const { t } = useTranslation('harness');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const harnesses = useHarnesses();
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('detail.label')}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={
        <div className="flex h-full flex-col gap-8 overflow-y-auto p-6">
          <Async query={harnesses}>
            {(list) => <SelectedUsage harness={selectedHarnessOf(list)} />}
          </Async>
          <CostSummary />
        </div>
      }
      main={
        <div className="h-full overflow-y-auto">
          <Page
            title={t('page.title')}
            description={t('page.description')}
            actions={!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
          >
            <div className="flex flex-col">
              <Async query={harnesses}>
                {(list) => (
                  <>
                    <HarnessRow harnesses={list} />
                    <SelectedRows harness={selectedHarnessOf(list)} />
                  </>
                )}
              </Async>
              <TicketsAtOnceRow />
            </div>
          </Page>
        </div>
      }
    />
  );
};
