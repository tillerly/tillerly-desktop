import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

// A Runner refused at its hello for a wire older than the control plane accepts (D117): it ended, and
// the member's sessions wait until Tillerly Desktop is updated there and opened again (D187) — what
// the Runner printed too.
export const RunnerOutdated = ({ runner }: { runner: RunnerView }) => {
  const { t } = useTranslation('runner');
  return (
    <Notice level="warning" title={t('paired.outdated', { name: runner.name })}>
      <span>{t('paired.update')}</span>
    </Notice>
  );
};
