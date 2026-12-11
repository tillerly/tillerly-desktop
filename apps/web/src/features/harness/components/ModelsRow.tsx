import { useTranslation } from 'react-i18next';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { ModelRow } from './ModelRow';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

const ModelList = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  if (harness.models.length === 0) {
    return <EmptyState title={t('models.empty')} />;
  }
  return (
    <ul className="rounded-lg border">
      {harness.models.map((model) => (
        <ModelRow key={model.id} model={model} harness={harness} />
      ))}
    </ul>
  );
};

// The Models row: the models of the harness in use, each enabled or not for the member (D44),
// one of them the default — the model of every agent.
export const ModelsRow = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  return (
    <SettingRow title={t('models.title')} hint={t('models.hint')}>
      <ModelList harness={harness} />
    </SettingRow>
  );
};
