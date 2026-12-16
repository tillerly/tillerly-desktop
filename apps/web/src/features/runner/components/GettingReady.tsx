import { useId } from 'react';
import { useTranslation } from 'react-i18next';

// The person's own machine not paired yet, or no longer, seen from a browser (D205): Tillerly sets it up by
// itself, so there is no code and nothing to press; the application says where it is.
export const GettingReady = () => {
  const { t } = useTranslation('runner');
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex max-w-2xl flex-col gap-1">
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {t('ready.title')}
      </h2>
      <p className="text-sm text-text-2">{t('ready.description')}</p>
      <p className="text-sm">{t('ready.openDesktop')}</p>
    </section>
  );
};
