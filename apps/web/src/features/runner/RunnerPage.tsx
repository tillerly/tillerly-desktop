import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Async } from '@tillerly/ui/organisms/Async';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { Page } from '@tillerly/ui/templates/Page';
import { type MachineRead, useMachine } from '@/features/machine';
import { useMyRunner } from '@/features/my-runner';
import { CODE_PARAM } from '@/lib/pages/paths/runner';
import { RunnerScreen } from './components/RunnerScreen';

// The application tells the machine a moment after the page opens: nothing of it is drawn before, as a
// browser's page would be.
const Screen = ({ machine }: { machine: MachineRead }) => {
  const [params, setParams] = useSearchParams();
  const mine = useMyRunner();
  if (machine === undefined) {
    return <Loading />;
  }
  return (
    <Async query={mine}>
      {(view) => (
        <RunnerScreen
          mine={view}
          machine={machine}
          linkedCode={params.get(CODE_PARAM) ?? ''}
          onSent={() => setParams({}, { replace: true })}
        />
      )}
    </Async>
  );
};

// Settings › This machine (D206): whether the person's machine works, and what their agents may do on it.
// The link a Runner prints opens it with its code filled in; the pairing sent, the code leaves the URL.
export const RunnerPage = () => {
  const { t } = useTranslation('runner');
  const machine = useMachine();
  return (
    <div className="h-full overflow-y-auto">
      <Page title={t('page.title')} description={t('page.description')}>
        <Screen machine={machine} />
      </Page>
    </div>
  );
};
