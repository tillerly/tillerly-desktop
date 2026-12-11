import { useTranslation } from 'react-i18next';
import { FieldError } from '@tillerly/ui/atoms/field';

// What the publisher recorded when it could not publish a draft. Nothing for a draft it did not fail.
export const PublishError = ({ error }: { error: string | null }) => {
  const { t } = useTranslation('plans');
  if (error === null) {
    return null;
  }
  return <FieldError>{t('drafts.notPublished', { error })}</FieldError>;
};
