import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Async } from '@tillerly/ui/organisms/Async';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { Page } from '@tillerly/ui/templates/Page';
import { RunnerScreen } from './components/RunnerScreen';
import { CODE_PARAM } from '@/lib/pages/paths/runner';
import { useMyRunner } from '@/features/my-runner';

// Settings › Runner (D54, D75): the member's own Runner, the worktree of the URL beside it. The
// link a Runner prints opens it with its code filled in; once paired, the code leaves the URL. Until
// the Runner is first read — or when that failed — the page says so under its title: whether its
// panes are drawn depends on it.
export const RunnerPage = ({ worktreeId }: { worktreeId: string | null }) => {
  const { t } = useTranslation('runner');
  const [params, setParams] = useSearchParams();
  const mine = useMyRunner();
  if (mine.data === undefined) {
    return (
      <Page title={t('page.title')} description={t('page.description')}>
        <Async query={mine}>{() => null}</Async>
      </Page>
    );
  }
  return (
    <PanesAsync query={mine}>
      {(view) => (
        <RunnerScreen
          view={view}
          worktreeId={worktreeId}
          linkedCode={params.get(CODE_PARAM) ?? ''}
          onPaired={() => setParams({}, { replace: true })}
        />
      )}
    </PanesAsync>
  );
};
