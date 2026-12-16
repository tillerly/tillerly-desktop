import { useTranslation } from 'react-i18next';
import { clientOf } from '@/lib/desktop/desktop';
import type { HelpByClient } from '../pairing';
import { ThisMachineButton } from './ThisMachineButton';

const InBrowser = () => {
  const { t } = useTranslation('runner');
  return <p className="text-sm">{t('ready.openDesktop')}</p>;
};

const HELP: HelpByClient = { browser: InBrowser, desktop: ThisMachineButton };

// Where the person's own machine says how it is (D205): This machine, opened from the application;
// in a browser, the application to open.
export const MachineHelp = () => {
  const Help = HELP[clientOf()];
  return <Help />;
};
