import { useTranslation } from 'react-i18next';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useDeleteAdrDraft } from '../queries';

// Deleting an ADR draft asks first. The card owns the write: a refusal is said under its button.
export const DeleteAdrButton = ({ planId, adrId }: { planId: string; adrId: string }) => {
  const { t } = useTranslation('plans');
  const remove = useDeleteAdrDraft();
  return (
    <div className="flex flex-col items-start gap-1">
      <ConfirmButton
        size="xs"
        variant="ghost"
        title={t('adrs.deleteTitle')}
        confirmLabel={t('drafts.confirmDelete')}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate({ planId, id: adrId })}
      >
        {t('drafts.delete')}
      </ConfirmButton>
      <ErrorNotice error={remove.error} />
    </div>
  );
};
