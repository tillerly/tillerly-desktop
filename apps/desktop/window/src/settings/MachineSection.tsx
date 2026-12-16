import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { Button } from '@tillerly/ui/atoms/button';
import { pairedLineOf, sinceLineOf } from './machine';
import { Section } from './Section';

// This machine, read only: its name and its pairing, since when, its data folder, and Pair
// again…, which the app asks first — it forgets the pairing. With this machine's own API, nothing of a
// pairing (D205): the application makes it, and makes it again, by itself.
export const MachineSection = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  return (
    <Section title={t('window.machine.title')} action={<PairAgain view={view} />}>
      <p className="font-medium">{pairedLineOf(view)}</p>
      <p className="text-text-2">{sinceLineOf(view)}</p>
      <p className="font-mono text-xs text-text-3">
        {t('window.machine.data', { dir: view.machine.dataDir })}
      </p>
    </Section>
  );
};

const PairAgain = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  if (view.here) {
    return null;
  }
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={view.busy}
      onClick={() => void window.runnerApp.act('pair_again')}
    >
      {t('window.machine.pairAgain')}
    </Button>
  );
};
