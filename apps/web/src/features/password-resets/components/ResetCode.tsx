import type { UsePasswordResetBody } from '@tillerly/contracts/password-resets/password-resets.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { CodeStepLinks, OneTimeCodeField } from '@/features/sign-in';
import { CODE_DIGITS } from '@/lib/form/code-steps';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { ROOT_PATH } from '@/lib/pages/paths';
import {
  EMPTY_NEW_PASSWORD,
  newPasswordWith,
  parseNewPassword,
  PASSWORD_ISSUES,
  type NewPasswordValues,
} from '../form';
import { useAskPasswordReset, useSetNewPassword } from '../queries';

interface ResetCodeProps {
  email: string;
  onAnotherEmail: () => void;
}

// The second step of a reset: the code and the new password. It never says whether an account uses
// the email. Right, the API has ended every sign-in and begun one: the person goes in at once, to
// the tenant opened when the URL names none.
export const ResetCode = ({ email, onAnotherEmail }: ResetCodeProps) => {
  const { t } = useTranslation('passwordResets');
  const navigate = useNavigate();
  const ask = useAskPasswordReset();
  const setNewPassword = useSetNewPassword();
  const [values, setValues] = useState<NewPasswordValues>(EMPTY_NEW_PASSWORD);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<UsePasswordResetBody, HTMLFormElement>(
    () => parseNewPassword(email, values),
    (body) =>
      setNewPassword.mutate(body, {
        onSuccess: () => void navigate(ROOT_PATH, { replace: true }),
      }),
  );
  return (
    <AuthSplit
      title={t('code.title')}
      description={t('code.description', { email, digits: CODE_DIGITS })}
    >
      <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <OneTimeCodeField
          value={values.code}
          onChange={(code) => setValues(newPasswordWith(values, { code }))}
          invalid={invalid}
        />
        <FormField label={t('code.password')}>
          {(id) => (
            <>
              <PasswordInput
                id={id}
                name="password"
                autoComplete="new-password"
                value={values.password}
                onChange={(event) =>
                  setValues(newPasswordWith(values, { password: event.target.value }))
                }
                aria-invalid={invalid.has('password')}
              />
              <InvalidField field="password" invalid={invalid} issues={PASSWORD_ISSUES} />
            </>
          )}
        </FormField>
        <BusyButton type="submit" className="w-full" busy={setNewPassword.isPending}>
          {t('code.submit')}
        </BusyButton>
        <p className="text-sm text-muted-foreground">{t('code.signsOut')}</p>
        <ErrorNotice error={setNewPassword.error} />
        <ErrorNotice error={ask.error} />
        <CodeStepLinks
          sending={ask.isPending}
          onSendAgain={() => ask.mutate({ email })}
          onAnotherEmail={onAnotherEmail}
        />
      </form>
    </AuthSplit>
  );
};
