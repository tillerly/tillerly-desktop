import type { PasswordResetBody } from '@tillerly/contracts/password-resets/password-resets.types';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { SIGN_IN_PATH } from '@/features/sign-in';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { EMAIL_ISSUES, parseResetEmail } from '../form';
import { useAskPasswordReset } from '../queries';

interface ResetEmailProps {
  email: string;
  onChange: (email: string) => void;
  onSent: () => void;
}

// The first step of a reset: the email a code is sent to.
export const ResetEmail = ({ email, onChange, onSent }: ResetEmailProps) => {
  const { t } = useTranslation('passwordResets');
  const ask = useAskPasswordReset();
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<PasswordResetBody, HTMLFormElement>(
    () => parseResetEmail(email),
    (body) => ask.mutate(body, { onSuccess: onSent }),
  );
  return (
    <AuthSplit title={t('title')} description={t('description')}>
      <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormField label={t('email')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="email"
                type="email"
                autoComplete="username"
                autoFocus
                value={email}
                onChange={(event) => onChange(event.target.value)}
                aria-invalid={invalid.has('email')}
              />
              <InvalidField field="email" invalid={invalid} issues={EMAIL_ISSUES} />
            </>
          )}
        </FormField>
        <BusyButton type="submit" className="w-full" busy={ask.isPending}>
          {t('submit')}
        </BusyButton>
        <ErrorNotice error={ask.error} />
        <p className="text-sm">
          <Link to={SIGN_IN_PATH} className="text-primary underline-offset-4 hover:underline">
            {t('back')}
          </Link>
        </p>
      </form>
    </AuthSplit>
  );
};
