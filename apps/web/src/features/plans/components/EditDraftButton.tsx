import { useTranslation } from 'react-i18next';
import { SwapButton } from '@tillerly/ui/molecules/SwapButton';

// Opens a draft's form in its card. Nothing while the draft cannot change. The focus comes back to it
// once the form closes (SwapFocus, D230).
export const EditDraftButton = ({ shown, onClick }: { shown: boolean; onClick: () => void }) => {
  const { t } = useTranslation('plans');
  if (!shown) {
    return null;
  }
  return (
    <SwapButton size="xs" variant="ghost" onClick={onClick}>
      {t('drafts.edit')}
    </SwapButton>
  );
};
