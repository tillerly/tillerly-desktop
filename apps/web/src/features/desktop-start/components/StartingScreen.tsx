import type { DesktopStart } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@tillerly/ui/atoms/spinner';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';
import { waitingWordsOf } from '../start';

// In place of the dashboard while this machine's API starts: its service installed,
// PostgreSQL started, a migration applied — or while its start waits for the system's keychain,
// locked — one column, as the update's screen; announced once.
export const StartingScreen = ({ start }: { start: DesktopStart }) => {
  const { t } = useTranslation('desktopStart');
  const words = waitingWordsOf(start);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <HelmMark />
        <div role="status" className="flex flex-col gap-2">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Spinner aria-hidden />
            {t(words.title)}
          </h1>
          <p className="text-sm text-muted-foreground">{t(words.body)}</p>
        </div>
      </div>
    </main>
  );
};
