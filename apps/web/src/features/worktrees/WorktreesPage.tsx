import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { reachOf, useMyRunner } from '@/features/my-runner';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { WORKTREES_PATH } from '@/lib/pages/paths/worktrees';
import { isUnlisted, listedOf } from '@/lib/pages/selection';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { Button } from '@tillerly/ui/atoms/button';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { WorktreeDetail } from './components/WorktreeDetail';
import { WorktreeList } from './components/WorktreeList';
import { useWorktrees } from './queries';

// The sizes the member gave the panes of Settings › Worktrees, kept in the browser (D143).
const PANES_ID = 'worktrees';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('worktrees');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('panes.open')}
    </Button>
  );
};

// Settings › Worktrees (D84, D206): the worktrees of the member's machine as it last listed them, and
// the one of the URL beside them, a sheet on a narrow window. One no longer listed — deleted, or of
// another machine — goes back to the list.
export const WorktreesPage = ({ worktreeId }: { worktreeId: string | null }) => {
  const { t } = useTranslation('worktrees');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const reach = reachOf(useMyRunner().data);
  const worktrees = useWorktrees();
  const listed = worktrees.data?.worktrees;
  const selected = listedOf(worktreeId, listed);
  if (isUnlisted(worktreeId, listed)) {
    return <Navigate to={inShownTenant(WORKTREES_PATH)} replace />;
  }
  return (
    <DetailPanes
      id={PANES_ID}
      wide={wide}
      label={t('panes.label')}
      open={detailsOpen}
      onOpenChange={setDetailsOpen}
      detail={
        <div className="h-full overflow-y-auto *:data-[slot=field-error]:p-6">
          <Async query={worktrees}>
            {() => <WorktreeDetail worktree={selected} reach={reach} />}
          </Async>
        </div>
      }
      main={
        <div className="h-full overflow-y-auto">
          <Page
            title={t('page.title')}
            description={t('page.description')}
            actions={!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
          >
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
