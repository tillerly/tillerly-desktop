import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { date } from '@tillerly/ui/lib/format/format';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { Trail } from '@tillerly/ui/molecules/Trail';
import { Page } from '@tillerly/ui/templates/Page';
import { useTenantKind } from '@/features/members';
import { RunDetail } from './components/RunDetail';
import { RunLog } from './components/RunLog';
import { RunNotices } from './components/RunNotices';
import { RunStatusBadge } from './components/RunStatusBadge';
import { StopRunButton } from './components/StopRunButton';
import { useRun } from './queries';
import { crumbsOf } from './run-crumbs';
import { LOG_GONE, logGoneOf } from './run-log';
import { isActive } from './run-status';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import { crumbsInShownTenant } from '@/lib/pages/tenant-paths';

// The sizes the member gave a session's panes, kept in the browser (D143).
const PANES_ID = 'run';

// Builder / ACME-143 / Resolver 1: where its work is, what it works on, then the session's slot.
const Title = ({ run }: { run: RunDetailView }) => (
  <Trail crumbs={crumbsInShownTenant(crumbsOf(run))}>{run.slotName}</Trail>
);

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('runs');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

// Its log while it is there; once deleted (D119), when and why — its lines are not asked for.
const LogOf = ({ run }: { run: RunDetailView }) => {
  const { t } = useTranslation('runs');
  const kind = useTenantKind();
  const gone = logGoneOf(run);
  if (gone === null) {
    return <RunLog run={run} live={isActive(run.status)} />;
  }
  return (
    <p className="px-6 text-sm text-text-3">
      {t(LOG_GONE[gone][kind], { date: date(run.logRemovedAt) })}
    </p>
  );
};

const RunScreen = ({ run }: { run: RunDetailView }) => {
  const { t } = useTranslation('runs');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('detail.label')}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={
        <div className="h-full overflow-y-auto">
          <RunDetail run={run} />
        </div>
      }
      main={
        <div className="flex h-full flex-col">
          <Page
            title={<Title run={run} />}
            actions={
              <>
                <RunStatusBadge status={run.status} blocked={Boolean(run.blockedReason)} />
                <StopRunButton run={run} />
                {!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
              </>
            }
          />
          {/* Why it waits or how it ended; nothing, and no padding, when it says nothing. */}
          <div className="flex flex-col gap-3 px-6 pt-4 empty:hidden">
            <RunNotices run={run} />
          </div>
          <LogOf run={run} />
        </div>
      }
    />
  );
};

// A session's page (/runs/:id): the sessions beside it in the sidebar; its header with where
// its work is, its status and Stop; why it waits or how it ended, and its log, filtered, in the main
// pane; its facts, destinations, denied tools and final report in the detail pane — a sheet on a
// narrow window.
export const RunPage = ({ id }: { id: string }) => {
  const run = useRun(id);
  return <PanesAsync query={run}>{(data) => <RunScreen run={data} />}</PanesAsync>;
};
