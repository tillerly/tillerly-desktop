import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { openThisMachine } from '@/lib/desktop/desktop';

// This machine, the application's window of the Runner (D180), opened through the bridge.
export const ThisMachineButton = () => {
  const { t } = useTranslation('runner');
  return (
    <Button variant="outline" className="w-fit" onClick={openThisMachine}>
      {t('desktop.openThisMachine')}
    </Button>
  );
};
