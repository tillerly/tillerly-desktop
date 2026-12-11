import { useTranslation } from 'react-i18next';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { relative } from '@tillerly/ui/lib/format/format';
import { factsLineOf } from '../import-selection';
import type { ImportableRepositoryView } from '@tillerly/contracts/projects/projects.types';

// Under a repository of the code host: its main branch and when it last changed, or that it is the
// member's project already.
export const ImportableFacts = ({ repository }: { repository: ImportableRepositoryView }) => {
  const { t } = useTranslation('workspace');
  if (repository.projectId !== null) {
    return <FieldDescription>{t('import.alreadyYours')}</FieldDescription>;
  }
  return (
    <FieldDescription>
      {factsLineOf(repository, (iso) => t('import.updated', { when: relative(iso) }))}
    </FieldDescription>
  );
};
