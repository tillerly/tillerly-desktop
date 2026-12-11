import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';

// Opens a draft's form in its card. Nothing while the draft cannot change.
export const EditDraftButton = ({ shown, onClick }: { shown: boolean; onClick: () => void }) => {
  const { t } = useTranslation('plans');
  if (!shown) {
    return null;
  }
  return (
    <Button size="xs" variant="ghost" onClick={onClick}>
      {t('drafts.edit')}
    </Button>
  );
};
