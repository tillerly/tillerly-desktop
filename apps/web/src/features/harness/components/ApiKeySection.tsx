import { useTranslation } from 'react-i18next';
import { wordsOf } from '../guidance';
import { HarnessApiKey } from './HarnessApiKey';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// With an API key: how the sessions receive it, and the key stored here.
export const ApiKeySection = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{t('auth.apiKey', wordsOf(harness))}</p>
      <HarnessApiKey harness={harness} />
    </div>
  );
};
