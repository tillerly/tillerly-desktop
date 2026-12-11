import { useTranslation } from 'react-i18next';
import { ThisMachineButton } from './ThisMachineButton';

// No Runner paired, in Tillerly Desktop (D180): the application pairs this machine by itself once
// the person is signed in; This machine says where it is.
export const DesktopPairing = () => {
  const { t } = useTranslation('runner');
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">{t('desktop.pairsItself')}</p>
      <ThisMachineButton />
    </div>
  );
};
