import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { FormField } from '@tillerly/ui/molecules/FormField';
import type { StartForm } from '../use-start-form';
import { StartBranchPicker } from './StartBranchPicker';
import type { ProjectTicketRepository } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

interface StartFieldsProps {
  form: StartForm;
  // The projects it can start in, those whose filters read it first (D132).
  repositories: ProjectTicketRepository[];
  // The new branch it starts on when no existing one is chosen (D136); null when not known.
  newBranch: string | null;
}

// Where it starts: its one project said, or a choice of them when several can take it (D132).
const RepositoryChoice = ({ form, repositories }: Omit<StartFieldsProps, 'newBranch'>) => {
  const { t } = useTranslation('builder');
  const [only] = repositories;
  if (repositories.length < 2) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t('start.repository')}</span>
        <span className="text-sm">{only?.name}</span>
      </div>
    );
  }
  return (
    <FormField label={t('start.repository')}>
      {(id) => (
        <NativeSelect
          id={id}
          size="sm"
          value={form.projectId}
          onChange={(event) => form.chooseRepository(event.target.value)}
        >
          {repositories.map((repository) => (
            <NativeSelectOption key={repository.id} value={repository.id}>
              {repository.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};

// What Start asks wherever it is asked: the project it starts in, and its branch (D136).
export const StartFields = ({ form, repositories, newBranch }: StartFieldsProps) => {
  const { t } = useTranslation('builder');
  return (
    <>
      <RepositoryChoice form={form} repositories={repositories} />
      <FormField label={t('start.branch.label')} description={t('start.branch.hint')}>
        {(fieldId, hintId) => (
          <StartBranchPicker
            id={fieldId}
            describedBy={hintId}
            projectId={form.projectId}
            value={form.branch}
            newBranch={newBranch}
            onChange={form.setBranch}
          />
        )}
      </FormField>
    </>
  );
};
