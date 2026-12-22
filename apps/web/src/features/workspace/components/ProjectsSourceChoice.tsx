import { PROJECTS_SOURCES } from '@tillerly/runner/protocol/settings/settings.constants';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldDescription, FieldLabel } from '@tillerly/ui/atoms/field';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { PROJECTS_SOURCE_LABEL } from '../labels';
import { type FolderListing, useSetProjectsSource } from '../queries';
import { listsFolderAfter, sourceBodyOf } from '../source';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

interface ProjectsSourceChoiceProps {
  settings: WorkspaceSettings;
  listing: FolderListing;
}

// Where all of the member's projects come from, a Segmented. Not confirmed: choosing again undoes
// it, and the projects keep their configuration. Back to the folder, its Runner lists it at once.
export const ProjectsSourceChoice = ({ settings, listing }: ProjectsSourceChoiceProps) => {
  const { t } = useTranslation('workspace');
  const choose = useSetProjectsSource();
  const labelId = useId();
  const change = (value: string) => {
    const body = sourceBodyOf(value);
    if (body) {
      choose.mutate(body, {
        onSuccess: (next) => {
          if (listsFolderAfter(next, listing.canAsk)) {
            listing.ask.mutate(undefined);
          }
        },
      });
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {/* The choice beside its label, not pushed to the far side as a Field row would. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FieldLabel id={labelId}>{t('source.label')}</FieldLabel>
        <Segmented
          labelledBy={labelId}
          options={PROJECTS_SOURCES.map((source) => ({
            value: source,
            label: t(PROJECTS_SOURCE_LABEL[source]),
          }))}
          value={settings.projectsSource}
          onChange={change}
          busy={choose.isPending}
        />
      </div>
      <FieldDescription>{t(`source.hint.${settings.projectsSource}`)}</FieldDescription>
      <ErrorNotice error={choose.error} />
    </div>
  );
};
