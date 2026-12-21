import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import {
  FOLDER_REFUSAL,
  FOLDERS,
  type FolderList,
  folderRefusalOf,
  isMachinePath,
} from '../folders';
import { changeTargetOf, rowWriteOf } from '../actions';
import { useChangeMachine } from '../use-machine';
import { RowRemove } from './RowRemove';
import { MachineRows } from './MachineRows';

interface MachineFoldersProps {
  list: FolderList;
  folders: readonly string[];
  // A command of the application under way: one at a time.
  busy: boolean;
}

// One list of the sandbox's folders (D206): what it is for, each folder whole, and one added by its path.
// What opens the sandbox wider is confirmed in the application's dialog; not confirmed, the path stays.
// A path it does not take says why under its field (FOLDER_REFUSAL).
export const MachineFolders = ({ list, folders, busy }: MachineFoldersProps) => {
  const { t } = useTranslation('machine');
  const id = useId();
  const words = FOLDERS[list];
  const change = useChangeMachine();
  const [path, setPath] = useState('');
  const refusal = folderRefusalOf(path);
  const refusalId = `${id}-refusal`;
  const locked = busy || change.isPending;
  const pendingTarget = changeTargetOf(change.isPending ? change.variables : undefined);
  const add = () =>
    change.mutate({ kind: words.add, path }, { onSuccess: (done) => done && setPath('') });
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="text-sm font-medium">
        {t(words.title)}
      </h3>
      <p className="text-sm text-text-2">{t(words.hint)}</p>
      <MachineRows
        none={t('sandbox.none')}
        rows={folders.map((folder) => ({ key: folder, text: folder, aside: null }))}
        actions={({ text: folder }) => (
          <RowRemove
            name={folder}
            write={rowWriteOf(locked, pendingTarget, folder)}
            onRemove={() => change.mutate({ kind: words.remove, path: folder })}
          />
        )}
      />
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <Input
          aria-label={t('sandbox.path', { list: t(words.title) })}
          className="font-mono"
          placeholder={t('sandbox.placeholder')}
          aria-invalid={refusal !== null}
          aria-describedby={refusalId}
          value={path}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setPath(event.target.value)}
        />
        <BusyButton type="submit" variant="outline" busy={locked} disabled={!isMachinePath(path)}>
          {t('sandbox.add')}
        </BusyButton>
      </form>
      <FieldError id={refusalId}>{refusal && t(FOLDER_REFUSAL[refusal])}</FieldError>
      <FieldError>{change.data === false && t('notDone')}</FieldError>
    </section>
  );
};
