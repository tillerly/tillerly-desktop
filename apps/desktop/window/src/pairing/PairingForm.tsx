import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { Button } from '@tillerly/ui/atoms/button';

// The machine's name, then Pair. The control plane is the release's (D180): never typed here.
export const PairingForm = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  return (
    <form
      className="flex flex-col gap-4 rounded-xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void window.runnerApp.pair();
      }}
    >
      <dl className="flex flex-col gap-1">
        <dt className="text-xs text-muted-foreground">{t('window.pairing.name')}</dt>
        <dd className="font-mono text-sm">{view.name}</dd>
      </dl>
      <div className="flex justify-end">
        <Button type="submit">{t('window.pairing.pair')}</Button>
      </div>
    </form>
  );
};
