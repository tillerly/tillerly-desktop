import { useEffect, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Progress } from '@tillerly/ui/atoms/progress';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';
import { downloadUpdate, restartToUpdate } from '@/lib/desktop/desktop';
import type { UpdateRequiredError } from '@/lib/http/client';
import { READY_RESTARTS, REQUIRED_STEP, type RequiredStep } from '../update';
import { useDesktopUpdate } from '../use-update';

// In place of the dashboard (D173): the version no longer supported and the one needed, Update
// now, and where the download is — one column, as the sign-in's pages, without their product half.
// Downloaded, the application restarts by itself, asking first while sessions run.
export const UpdateRequiredScreen = ({ required }: { required: UpdateRequiredError }) => {
  const { t } = useTranslation('desktopUpdate');
  const update = useDesktopUpdate();
  const step = REQUIRED_STEP[update.phase];
  const restarts = READY_RESTARTS[update.phase];
  useEffect(() => {
    if (restarts) {
      restartToUpdate();
    }
  }, [restarts]);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <HelmMark />
        <h1 className="text-2xl font-semibold tracking-tight">{t('required.title')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('required.unsupported', { version: required.version, minimum: required.minimum })}
        </p>
        <RequiredLine step={step} version={update.version} percent={update.percent} />
        <RequiredAction action={step.action} />
        <p className="text-sm text-muted-foreground">{t('required.sessionsKeep')}</p>
      </div>
    </main>
  );
};

interface LineProps {
  version: string;
  percent: number;
}

const Downloading = ({ version, percent }: LineProps) => {
  const { t } = useTranslation('desktopUpdate');
  const line = t('required.downloading', { version });
  return (
    <div role="status" className="flex flex-col gap-2 text-sm">
      {line}
      <Progress value={percent} aria-label={line} />
    </div>
  );
};

const Ready = () => {
  const { t } = useTranslation('desktopUpdate');
  return (
    <p role="status" className="text-sm">
      {t('required.ready')}
    </p>
  );
};

const Failed = () => {
  const { t } = useTranslation('desktopUpdate');
  return (
    <p role="alert" className="text-sm text-destructive">
      {t('failed')}
    </p>
  );
};

// The line beside the title, by where the download is.
const LINES: Readonly<Record<NonNullable<RequiredStep['line']>, ComponentType<LineProps>>> = {
  downloading: Downloading,
  ready: Ready,
  failed: Failed,
};

const RequiredLine = ({
  step,
  version,
  percent,
}: {
  step: RequiredStep;
  version: string | null;
  percent: number | null;
}) => {
  if (step.line === null) {
    return null;
  }
  const Line = LINES[step.line];
  return <Line version={version ?? ''} percent={percent ?? 0} />;
};

const RequiredAction = ({ action }: { action: RequiredStep['action'] }) => {
  const { t } = useTranslation('desktopUpdate');
  if (action === null) {
    return null;
  }
  const labels = { download: t('required.updateNow'), retry: t('tryAgain') } as const;
  return (
    <Button className="self-start" onClick={downloadUpdate}>
      {labels[action]}
    </Button>
  );
};
