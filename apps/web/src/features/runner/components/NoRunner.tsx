import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { PairingForm } from './PairingForm';

interface NoRunnerProps {
  inApplication: boolean;
  linkedCode: string;
  onPaired: () => void;
}

// No machine paired: the member's queued sessions wait for one, and in a browser how one is — by itself once
// Tillerly Desktop is signed in there (D180, D187); in the application the machine's state says where it is,
// with Pair beside it. The code's form stays for a Runner started from a checkout, which prints one.
export const NoRunner = ({ inApplication, linkedCode, onPaired }: NoRunnerProps) => {
  const { t } = useTranslation('runner');
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-xl font-semibold tracking-tight">
          {t('none.title')}
        </h2>
        <p className="text-sm text-text-2">{t('none.description')}</p>
      </div>
      {!inApplication && <p className="text-sm">{t('pairing.openDesktop')}</p>}
      <PairingForm linkedCode={linkedCode} replaces={null} onPaired={onPaired} />
    </section>
  );
};
