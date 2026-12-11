import { useTranslation } from 'react-i18next';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useDeleteDomainTerm } from '../queries';

// Deleting a domain term asks first, as every draft's delete. The card owns the write: a
// refusal is said under its button.
export const DeleteTermButton = ({
  planId,
  termId,
  term,
}: {
  planId: string;
  termId: string;
  term: string;
}) => {
  const { t } = useTranslation('plans');
  const remove = useDeleteDomainTerm();
  return (
    <div className="flex flex-col items-start gap-1">
      <ConfirmButton
        size="xs"
        variant="ghost"
        title={t('terms.deleteTitle', { term })}
        confirmLabel={t('drafts.confirmDelete')}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate({ planId, id: termId })}
      >
        {t('drafts.delete')}
      </ConfirmButton>
      <ErrorNotice error={remove.error} />
    </div>
  );
};
