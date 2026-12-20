import type { MyRunnerView, RunnerView } from '@tillerly/contracts/runners/runners.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { MachineNotices, MachineSections } from '@/features/machine';
import { useTenantKind } from '@/features/members';
import { MachineState } from './MachineState';
import { NoMachine } from './NoMachine';
import { PairAnother } from './PairAnother';
import { RunnerNotice } from './RunnerNotice';

interface RunnerScreenProps {
  mine: MyRunnerView;
  // What the application tells of the machine; none in a browser.
  machine: DesktopMachine | null;
  // The code of the link the Runner printed, or none.
  linkedCode: string;
  onPaired: () => void;
}

// The machine's own settings, which only the application reaches: in a browser, where they are.
const Settings = ({ machine }: Pick<RunnerScreenProps, 'machine'>) => {
  const { t } = useTranslation('runner');
  const tenantKind = useTenantKind();
  if (machine === null) {
    return <p className="text-sm text-text-2">{t('elsewhere')}</p>;
  }
  return (
    <>
      <MachineNotices machine={machine} />
      <MachineSections machine={machine} tenantKind={tenantKind} />
    </>
  );
};

// No machine paired: in a browser, how one is; in the application, its state first — it pairs itself.
const Unpaired = ({ mine, machine, linkedCode, onPaired }: RunnerScreenProps) => {
  if (machine === null) {
    return <NoMachine inApplication={false} linkedCode={linkedCode} onPaired={onPaired} />;
  }
  return (
    <>
      <MachineState mine={mine} machine={machine} />
      <NoMachine inApplication linkedCode={linkedCode} onPaired={onPaired} />
      <Settings machine={machine} />
    </>
  );
};

const Paired = ({
  mine,
  machine,
  linkedCode,
  onPaired,
  runner,
}: RunnerScreenProps & { runner: RunnerView }) => (
  <>
    <MachineState mine={mine} machine={machine} />
    <RunnerNotice runner={runner} inApplication={machine !== null} />
    <Settings machine={machine} />
    <PairAnother runner={runner} linkedCode={linkedCode} onPaired={onPaired} />
  </>
);

// Settings › This machine once it is read (D206): its state, what the page warns of, its settings, and the
// way to pair one — or another in its place.
export const RunnerScreen = ({ mine, machine, linkedCode, onPaired }: RunnerScreenProps) => {
  if (mine.runner === null) {
    return <Unpaired mine={mine} machine={machine} linkedCode={linkedCode} onPaired={onPaired} />;
  }
  return (
    <Paired
      runner={mine.runner}
      mine={mine}
      machine={machine}
      linkedCode={linkedCode}
      onPaired={onPaired}
    />
  );
};
