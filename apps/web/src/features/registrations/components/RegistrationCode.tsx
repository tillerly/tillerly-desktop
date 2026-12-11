import type { VerifyRegistrationBody } from '@tillerly/contracts/registrations/registrations.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { CodeStepLinks, OneTimeCodeField } from '@/features/sign-in';
import { CODE_DIGITS, CODE_MINUTES } from '@/lib/form/code-steps';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { ROOT_PATH } from '@/lib/pages/paths';
import { tenantPathOf } from '@/lib/pages/tenant-paths';
import { parseVerification, registrationOf, type RegistrationValues } from '../form';
import { useRegister, useVerifyRegistration } from '../queries';

interface RegistrationCodeProps {
  values: RegistrationValues;
  onAnotherEmail: () => void;
}

// The second step of a registration (D174): the code sent to the email, verified with the password
// it was asked with; right, the person's own tenant opens, on its home. Its refusal is the API's
// sentence; a new code is the same registration asked again, its refusal for too many sends the
// errors bundle's.
export const RegistrationCode = ({ values, onAnotherEmail }: RegistrationCodeProps) => {
  const { t } = useTranslation('registrations');
  const navigate = useNavigate();
  const register = useRegister();
  const verify = useVerifyRegistration();
  const [code, setCode] = useState('');
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<VerifyRegistrationBody, HTMLFormElement>(
    () => parseVerification(values, code),
    (body) =>
      verify.mutate(body, {
        onSuccess: ({ tenantId }) =>
          void navigate(tenantPathOf(tenantId, ROOT_PATH), { replace: true }),
      }),
  );
  return (
    <AuthSplit
      title={t('code.title')}
      description={t('code.description', {
        digits: CODE_DIGITS,
        email: values.email,
        minutes: CODE_MINUTES,
      })}
    >
      <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <OneTimeCodeField value={code} onChange={setCode} invalid={invalid} />
        <BusyButton type="submit" className="w-full" busy={verify.isPending}>
          {t('code.submit')}
        </BusyButton>
        <ErrorNotice error={verify.error} />
        <ErrorNotice error={register.error} />
        <CodeStepLinks
          sending={register.isPending}
          onSendAgain={() => register.mutate(registrationOf(values))}
          onAnotherEmail={onAnotherEmail}
        />
      </form>
    </AuthSplit>
  );
};
