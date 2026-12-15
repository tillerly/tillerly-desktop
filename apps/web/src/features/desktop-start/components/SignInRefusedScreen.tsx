import type { DesktopStart } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { TriangleAlertIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';
import { signInDetailsOf } from '../start';
import { StartActions } from './StartActions';
import { WhatFailed } from './WhatFailed';

// In place of the dashboard once this machine's API answered but did not sign the person in with the
// local secret: its title, what failed and its first line, Try again — the
// sign-in asked again — and Copy the details, and nothing else. The column of the failed start's screen.
export const SignInRefusedScreen = ({ start }: { start: DesktopStart }) => {
  const { t } = useTranslation('desktopStart');
  const refusal = start.refusal ?? '';
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="flex w-full max-w-md flex-col gap-5">
        <HelmMark />
        <div role="alert">
          <h1 className="flex items-start gap-2 text-2xl font-semibold tracking-tight">
            <TriangleAlertIcon aria-hidden className="mt-1 size-5 shrink-0 text-destructive" />
            {t('signInRefused.title')}
          </h1>
        </div>
        <WhatFailed line={refusal} />
        <StartActions details={signInDetailsOf(t, refusal, start.version)} />
      </div>
    </main>
  );
};
