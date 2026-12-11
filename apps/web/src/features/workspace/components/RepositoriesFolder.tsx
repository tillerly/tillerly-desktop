import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldError } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { StaleNotice } from '@tillerly/ui/molecules/StaleNotice';
import { inputValueOf } from '@/lib/form/form';
import { folderBody } from '../form';
import { type FolderListing, useUpdateSettings } from '../queries';
import { listsFolderAfter } from '../source';
import { ScanNote } from './ScanNote';
import { ScanSummaryLine } from './ScanSummaryLine';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

interface RepositoriesFolderProps {
  settings: WorkspaceSettings;
  // The card's listing of the folder by the member's Runner, which the choice of the source asks too.
  listing: FolderListing;
}

// The repositories folder of a member whose projects come from it: saved, then listed by their Runner
// on their machine when it can be asked — else saved, and the note says why it is not
// listed. Two writes, each with its refusal: the folder not saved, or the Runner not asked; and what
// the Runner answered: what it found, or why it could not list the folder — announced as it lands.
export const RepositoriesFolder = ({ settings, listing }: RepositoriesFolderProps) => {
  const { t } = useTranslation('workspace');
  const save = useUpdateSettings();
  // Seeded once from the settings, which are not polled: what is typed is never overwritten.
  const [reposRoot, setReposRoot] = useState(inputValueOf(settings.reposRoot));
  const { ask, view, finding, canAsk, note, busy } = listing;

  const saveAndList = () =>
    save.mutate(folderBody(reposRoot), {
      onSuccess: (next) => {
        if (listsFolderAfter(next, canAsk)) {
          ask.mutate(undefined);
        }
      },
    });

  return (
    <>
      <Field orientation="horizontal" className="items-end">
        <FormField label={t('folder.label')} className="flex-1">
          {(id) => (
            <Input
              id={id}
              value={reposRoot}
              onChange={(event) => setReposRoot(event.target.value)}
              placeholder={t('folder.placeholder')}
            />
          )}
        </FormField>
        <BusyButton busy={save.isPending || busy} onClick={saveAndList}>
          {t('folder.submit')}
        </BusyButton>
      </Field>
      <div role="status">
        <ScanSummaryLine result={finding.result} />
      </div>
      <FieldError>{finding.failure}</FieldError>
      <ScanNote note={note} />
      <ErrorNotice error={save.error} />
      <ErrorNotice error={ask.error} />
      <StaleNotice error={view.error} />
    </>
  );
};
