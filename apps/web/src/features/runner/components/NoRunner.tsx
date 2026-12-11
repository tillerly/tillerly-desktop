import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { clientOf } from '@/lib/desktop/desktop';
import type { HelpByClient } from '../pairing';
import { BrowserPairing } from './BrowserPairing';
import { DesktopPairing } from './DesktopPairing';
import { PairingForm } from './PairingForm';

// How a machine is paired, by where the dashboard runs (D180, D187): in a browser, that Tillerly Desktop
// pairs it; in the application, This machine, which pairs itself.
const PAIRING_HELP: HelpByClient = {
  browser: BrowserPairing,
  desktop: DesktopPairing,
};

interface NoRunnerProps {
  linkedCode: string;
  onPaired: () => void;
}

// No Runner paired: the member's queued sessions wait for one, and the way to pair one, the page's
// only content; the code's form stays for a Runner started from a checkout, which prints one.
export const NoRunner = ({ linkedCode, onPaired }: NoRunnerProps) => {
  const { t } = useTranslation('runner');
  const id = useId();
  const Help = PAIRING_HELP[clientOf()];
  return (
    <section aria-labelledby={id} className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-xl font-semibold tracking-tight">
          {t('none.title')}
        </h2>
        <p className="text-sm text-text-2">{t('none.description')}</p>
      </div>
      <Help />
      <PairingForm linkedCode={linkedCode} replaces={null} onPaired={onPaired} />
    </section>
  );
};
