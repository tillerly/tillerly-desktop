import { CircleAlertIcon, CopyIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AppFailure } from '@desktop/app/runner-app.interface';
import { Alert, AlertDescription, AlertTitle } from '@tillerly/ui/atoms/alert';
import { Button } from '@tillerly/ui/atoms/button';

// A command of the Runner refused: what it said, and the command to try in a terminal.
export const FailureNotice = ({ failure }: { failure: AppFailure | null }) => {
  const { t } = useTranslation();
  if (failure === null) {
    return null;
  }
  return (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertTitle>{t('window.failure.title')}</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <pre className="font-mono text-xs whitespace-pre-wrap text-foreground">{failure.said}</pre>
        <FailureCommand command={failure.command} />
      </AlertDescription>
    </Alert>
  );
};

const FailureCommand = ({ command }: { command: string | null }) => {
  const { t } = useTranslation();
  if (command === null) {
    return null;
  }
  return (
    <div className="flex flex-col gap-1">
      <span>{t('window.failure.command')}</span>
      <div className="flex items-start gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground">
          {command}
        </code>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t('window.failure.copy')}
          onClick={() => void window.runnerApp.copy(command)}
        >
          <CopyIcon />
        </Button>
      </div>
    </div>
  );
};
