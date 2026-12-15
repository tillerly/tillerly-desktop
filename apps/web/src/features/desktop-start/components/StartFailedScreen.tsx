import type { DesktopStart } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { ChevronRightIcon, FolderOpenIcon, TriangleAlertIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { showStartCopy } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';
import { NumberedSteps } from '@tillerly/ui/molecules/NumberedSteps';
import { detailsOf, FAILED_TITLE } from '../start';
import { StartActions } from './StartActions';
import { WhatFailed } from './WhatFailed';

// In place of the dashboard once this machine's API failed to start: it answers "why can't I use Tillerly, and what do I do?" — first that the
// data is safe when a copy was kept, then the first line of what failed, the copy with Show the copy,
// Try again (the copy put back and the migration tried again) and Copy the details; to go
// back, the two steps, in a disclosure. No restore in one click.
export const StartFailedScreen = ({ start }: { start: DesktopStart }) => {
  const { t } = useTranslation('desktopStart');
  const failure = start.failure;
  if (failure === null) {
    return null;
  }
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="flex w-full max-w-md flex-col gap-5">
        <HelmMark />
        <div role="alert" className="flex flex-col gap-2">
          <h1 className="flex items-start gap-2 text-2xl font-semibold tracking-tight">
            <TriangleAlertIcon aria-hidden className="mt-1 size-5 shrink-0 text-destructive" />
            {t(FAILED_TITLE[failure.kind])}
          </h1>
          <Safe backup={failure.backup} />
        </div>
        <WhatFailed line={failure.firstLine} />
        <TheCopy backup={failure.backup} />
        <StartActions details={detailsOf(t, failure, start.version)} />
        <GoBack backup={failure.backup} />
      </div>
    </main>
  );
};

// That the data is safe: said only when a copy was kept.
const Safe = ({ backup }: { backup: string | null }) => {
  const { t } = useTranslation('desktopStart');
  if (backup === null) {
    return null;
  }
  return <p className="text-sm text-muted-foreground">{t('failed.safe')}</p>;
};

// The copy kept before the migration, its folder, and Show the copy.
const TheCopy = ({ backup }: { backup: string | null }) => {
  const { t } = useTranslation('desktopStart');
  if (backup === null) {
    return null;
  }
  return (
    <section aria-labelledby="start-copy" className="flex flex-col gap-2">
      <h2 id="start-copy" className="text-sm font-medium">
        {t('failed.copy')}
      </h2>
      <p className="font-mono text-xs break-all text-muted-foreground">{backup}</p>
      <Button variant="outline" size="sm" className="self-start" onClick={showStartCopy}>
        <FolderOpenIcon aria-hidden />
        {t('failed.showCopy')}
      </Button>
    </section>
  );
};

// To go back: install the version before, then put the copy back — the two steps in a
// disclosure, only when a copy was kept.
const GoBack = ({ backup }: { backup: string | null }) => {
  const { t } = useTranslation('desktopStart');
  if (backup === null) {
    return null;
  }
  return (
    <Collapsible className="flex flex-col gap-2 text-sm text-muted-foreground">
      <p>{t('failed.goBack')}</p>
      <CollapsibleTrigger asChild>
        <Button variant="link" size="sm" className="group self-start px-0">
          {t('failed.how')}
          <ChevronRightIcon
            aria-hidden
            className="transition-transform group-data-[state=open]:rotate-90"
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <NumberedSteps steps={[t('failed.howSteps.install'), t('failed.howSteps.putBack')]} />
      </CollapsibleContent>
    </Collapsible>
  );
};
