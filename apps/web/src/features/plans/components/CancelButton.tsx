import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { Button } from '@tillerly/ui/atoms/button';

// Puts a form away, unsaved. It never submits the form it is in.
export const CancelButton = ({
  size,
  onClick,
}: Pick<ComponentProps<typeof Button>, 'size'> & { onClick: () => void }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  return (
    <Button type="button" size={size} variant="outline" onClick={onClick}>
      {t('cancel')}
    </Button>
  );
};
