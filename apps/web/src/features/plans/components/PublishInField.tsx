import { useTranslation } from 'react-i18next';
import { useProjects } from '@/features/workspace';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Async } from '@tillerly/ui/organisms/Async';
import { choiceShownOf, documentationDiffers, documentedOf } from '../documentation-choice';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface PublishInFieldProps {
  projectIds: readonly string[];
  // The repository chosen; '' for none chosen yet.
  value: string;
  onChange: (projectId: string) => void;
}

interface PublishInSelectProps extends PublishInFieldProps {
  projects: readonly ProjectView[];
}

const PublishInSelect = ({ projects, projectIds, value, onChange }: PublishInSelectProps) => {
  const { t } = useTranslation('plans');
  if (!documentationDiffers(projects, projectIds)) {
    return null;
  }
  return (
    <FormField label={t('publishIn.label')} description={t('publishIn.hint')}>
      {(id, describedBy) => (
        <NativeSelect
          id={id}
          name="documentationProjectId"
          value={choiceShownOf(projects, projectIds, value)}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={describedBy}
        >
          <NativeSelectOption value="">{t('publishIn.none')}</NativeSelectOption>
          {documentedOf(projects, projectIds).map((project) => (
            <NativeSelectOption key={project.id} value={project.id}>
              {project.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};

// Where a plan publishes its ADRs and terms, asked only when its repositories' Documentation
// differs: a select of the ones that have one.
export const PublishInField = (props: PublishInFieldProps) => {
  const projects = useProjects();
  return <Async query={projects}>{(list) => <PublishInSelect projects={list} {...props} />}</Async>;
};
