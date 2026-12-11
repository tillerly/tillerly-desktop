import { useTranslation } from 'react-i18next';

// Pairing another machine (D187): the other machine pairs itself once the person signs in to Tillerly
// Desktop there, wherever this page is open.
export const OtherMachinePairs = () => {
  const { t } = useTranslation('runner');
  return <p className="text-sm">{t('pairing.pairsAnother')}</p>;
};
