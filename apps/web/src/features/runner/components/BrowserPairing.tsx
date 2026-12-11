import { useTranslation } from 'react-i18next';

// No Runner paired, in a browser (D187): the machine pairs itself once the person signs in to Tillerly
// Desktop there.
export const BrowserPairing = () => {
  const { t } = useTranslation('runner');
  return <p className="text-sm">{t('pairing.openDesktop')}</p>;
};
