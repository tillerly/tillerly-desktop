import { CheckIcon } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import type { RefusedFolder } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useMachine } from '@/features/machine';
import { Button } from '@tillerly/ui/atoms/button';
import { FieldError } from '@tillerly/ui/atoms/field';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FOLDER_REFUSAL } from '../refused-folders';
import { useAllowFolders } from '../use-allow-folders';

// A folder the session was refused, whole, and why.
const Refused = ({ folder }: { folder: RefusedFolder }) => {
  const { t } = useTranslation('runs');
  return (
    <div className="flex flex-col gap-1">
      <span className="font-mono text-xs break-all">{folder.path}</span>
      <span className="text-xs text-text-3">{t(FOLDER_REFUSAL[folder.kind])}</span>
    </div>
  );
};

const Allowed = () => {
  const { t } = useTranslation('runs');
  return (
    <span className="flex items-center gap-1 text-sm text-text-2">
      <CheckIcon className="size-4" aria-hidden />
      {t('folders.allowed')}
    </span>
  );
};

interface AllowanceProps {
  folder: RefusedFolder;
  folders: ReturnType<typeof useAllowFolders>;
}

// What a folder offers: to be allowed, or that it is.
const Allowance = ({ folder, folders }: AllowanceProps) => {
  const { t } = useTranslation('runs');
  if (folders.isAllowed(folder)) {
    return <Allowed />;
  }
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={folders.isAsked}
      aria-label={t('folders.allowNamed', { path: folder.path })}
      onClick={() => folders.allow(folder)}
    >
      {t('folders.allow')}
    </Button>
  );
};

// Why the last one was not allowed: not confirmed, or refused by the machine, in its words; nothing else.
const NotDone = ({ machine, shown }: { machine: DesktopMachine; shown: boolean }) => {
  const { t } = useTranslation('runs');
  if (!shown) {
    return null;
  }
  return <FieldError>{machine.failure?.said ?? t('folders.notDone')}</FieldError>;
};

// In the application: each folder allowed behind its dialog, and what starts again once all are.
const Allowing = ({ run, machine }: { run: RunDetailView; machine: DesktopMachine }) => {
  const { t } = useTranslation('runs');
  const folders = useAllowFolders(run, machine);
  return (
    <>
      <ul className="flex flex-col gap-3">
        {run.refusedFolders.map((folder) => (
          <li key={folder.path} className="flex flex-col items-start gap-2">
            <Refused folder={folder} />
            <Allowance folder={folder} folders={folders} />
          </li>
        ))}
      </ul>
      <NotDone machine={machine} shown={folders.notDone} />
      <p role="status" className="text-sm empty:hidden">
        {folders.restarted && t('folders.restarted')}
      </p>
      <ErrorNotice error={folders.refusal} />
    </>
  );
};

// In a browser, where they are allowed: in the application, on that machine.
const Elsewhere = ({ run }: { run: RunDetailView }) => {
  const { t } = useTranslation('runs');
  return (
    <>
      <ul className="flex flex-col gap-3">
        {run.refusedFolders.map((folder) => (
          <li key={folder.path}>
            <Refused folder={folder} />
          </li>
        ))}
      </ul>
      <p className="text-sm text-text-2">{t('folders.elsewhere')}</p>
    </>
  );
};

// Allowed here, in the application; in a browser, only listed.
const Folders = ({ run }: { run: RunDetailView }) => {
  const machine = useMachine();
  if (!machine) {
    return <Elsewhere run={run} />;
  }
  return <Allowing run={run} machine={machine} />;
};

// The folders a session of the person's own was refused and they may allow (D206); nothing when it was
// refused none.
export const RefusedFolders = ({ run }: { run: RunDetailView }) => {
  const { t } = useTranslation('runs');
  const id = useId();
  if (run.refusedFolders.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-sm font-medium">
          {t('folders.title')}
        </h2>
        <p className="text-xs text-text-3">{t('folders.hint')}</p>
      </div>
      <Folders run={run} />
    </section>
  );
};
