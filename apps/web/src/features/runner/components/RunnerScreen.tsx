import { useTranslation } from 'react-i18next';
import { Page } from '@tillerly/ui/templates/Page';
import { reachOf } from '@/features/my-runner';
import { NoRunner } from './NoRunner';
import { RunnerPanes } from './RunnerPanes';
import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';

interface RunnerScreenProps {
  view: MyRunnerView;
  // The worktree of the URL, if one was chosen.
  worktreeId: string | null;
  // The code of the link the Runner printed, or none.
  linkedCode: string;
  onPaired: () => void;
}

// No Runner paired: the way to pair one, alone and large, with no detail pane. Else the Runner
// and its worktrees, beside the worktree chosen.
export const RunnerScreen = ({ view, worktreeId, linkedCode, onPaired }: RunnerScreenProps) => {
  const { t } = useTranslation('runner');
  if (view.runner === null) {
    return (
      <div className="h-full overflow-y-auto">
        <Page title={t('page.title')} description={t('page.description')}>
          <NoRunner linkedCode={linkedCode} onPaired={onPaired} />
        </Page>
      </div>
    );
  }
  return (
    <RunnerPanes
      runner={view.runner}
      reach={reachOf(view)}
      worktreeId={worktreeId}
      linkedCode={linkedCode}
      onPaired={onPaired}
    />
  );
};
