import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { Button } from '@tillerly/ui/atoms/button';

// The code the Runner was given — asked for first —, while the application approves it by itself
// (D180); the pairing cancelled.
export const PairingCode = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5" aria-live="polite">
      <CodeLine code={view.pairing?.code ?? null} host={view.host ?? ''} />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => void window.runnerApp.act('cancel_pairing')}>
          {t('window.pairing.cancel')}
        </Button>
      </div>
    </div>
  );
};

const CodeLine = ({ code, host }: { code: string | null; host: string }) => {
  const { t } = useTranslation();
  if (code === null) {
    return <p className="text-text-2">{t('window.pairing.asking', { host })}</p>;
  }
  return (
    <dl className="flex flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{t('window.pairing.code')}</dt>
      <dd className="font-mono text-2xl font-semibold tracking-widest">{code}</dd>
    </dl>
  );
};
