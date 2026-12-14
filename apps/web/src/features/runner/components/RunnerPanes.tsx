import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { isUnlisted, listedOf } from '@/lib/pages/selection';
import { Button } from '@tillerly/ui/atoms/button';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import type { RunnerReach } from '@/features/my-runner';
import { pairAnotherOpensAt } from '../pairing';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { useWorktrees } from '../queries';
import { PairAnother } from './PairAnother';
import { RunnerSlots } from './RunnerSlots';
import { RunnerStatus } from './RunnerStatus';
import { WorktreeDetail } from './WorktreeDetail';
import { WorktreeList } from './WorktreeList';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';
import type { WorktreeView } from '@tillerly/contracts/worktrees/worktrees.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The sizes the member gave the panes of Settings › Runner, kept in the browser (D143).
const PANES_ID = 'runner';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('runner');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

interface RunnerPanesProps {
  runner: RunnerView;
  // Whether the Runner can be asked now: to list its worktrees, to delete one.
  reach: RunnerReach;
  worktreeId: string | null;
  linkedCode: string;
  onPaired: () => void;
}

// A Runner paired: its status, its slots and its worktrees in the main pane; the worktree
// chosen in the detail pane, a sheet on a narrow window, with the way to pair another machine pinned
// under it — open at once when the link of another Runner opened the page. A worktree no longer
// listed — deleted, or of another Runner — goes back to the page.
export const RunnerPanes = ({
  runner,
  reach,
  worktreeId,
  linkedCode,
  onPaired,
}: RunnerPanesProps) => {
  const { t } = useTranslation('runner');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(linkedCode !== '');
  const worktrees = useWorktrees();
  const listed: readonly WorktreeView[] | undefined = worktrees.data?.worktrees;
  const selected = listedOf(worktreeId, listed);
  if (isUnlisted(worktreeId, listed)) {
    return <Navigate to={inShownTenant(RUNNER_PATH)} replace />;
  }
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('detail.label')}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto *:data-[slot=field-error]:p-6">
            <Async query={worktrees}>
              {() => <WorktreeDetail worktree={selected} reach={reach} />}
            </Async>
          </div>
          <PairAnother
            // Another worktree chosen opens it as that choice wants it.
            key={selected?.id ?? 'none'}
            defaultOpen={pairAnotherOpensAt(selected !== null, linkedCode)}
            runner={runner}
            linkedCode={linkedCode}
            onPaired={onPaired}
          />
        </div>
      }
      main={
        <div className="h-full overflow-y-auto">
          <Page
            title={t('page.title')}
            description={t('page.description')}
            actions={!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
          >
            <RunnerStatus runner={runner} />
            <RunnerSlots />
            <WorktreeList
              worktrees={worktrees}
              reach={reach}
              selectedId={selected?.id ?? null}
              onChoose={() => setDetailsOpen(!wide)}
            />
          </Page>
        </div>
      }
    />
  );
};
