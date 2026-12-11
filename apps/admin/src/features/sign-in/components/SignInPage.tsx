import type { SignInBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { EMPTY_SIGN_IN, FIELD_ISSUES, parseSignIn, type SignInValues } from '../form';
import { nextPathOf } from '../next';
import { useSignIn } from '../queries';

// Where a super admin signs in to the control panel (D115, D116), on the two halves of the
// design (07-sign-in): their email and password, then back to the panel's page they were sent
// away from. The refusal is the API's own sentence — the same for a wrong password and an email nobody
// has —, and a forgotten password is another super admin's link to give, never this page's.
export const SignInPage = () => {
  const { t } = useTranslation('signIn');
  const { state } = useLocation();
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [values, setValues] = useState<SignInValues>(EMPTY_SIGN_IN);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<SignInBody, HTMLFormElement>(
    () => parseSignIn(values),
    (body) =>
      signIn.mutate(body, { onSuccess: () => navigate(nextPathOf(state), { replace: true }) }),
  );

  return (
    <AuthSplit title={t('title')} description={t('description')}>
      {/* noValidate: the contract's schema says what a field needs, in the feature's words. */}
      <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FieldGroup>
          <FormField label={t('email')}>
            {(id) => (
              <>
                <Input
                  id={id}
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  value={values.email}
                  onChange={(event) => {
                    const email = event.target.value;
                    setValues((current) => ({ email, password: current.password }));
                  }}
                  aria-invalid={invalid.has('email')}
                />
                <InvalidField field="email" invalid={invalid} issues={FIELD_ISSUES} />
              </>
            )}
          </FormField>
          <FormField label={t('password')}>
            {(id) => (
              <>
                <PasswordInput
                  id={id}
                  name="password"
                  autoComplete="current-password"
                  value={values.password}
                  onChange={(event) => {
                    const password = event.target.value;
                    setValues((current) => ({ email: current.email, password }));
                  }}
                  aria-invalid={invalid.has('password')}
                />
                <InvalidField field="password" invalid={invalid} issues={FIELD_ISSUES} />
              </>
            )}
          </FormField>
        </FieldGroup>
        <BusyButton type="submit" className="w-full" busy={signIn.isPending}>
          {t('submit')}
        </BusyButton>
        <ErrorNotice error={signIn.error} />
        <p className="text-sm text-muted-foreground">{t('forgotten')}</p>
      </form>
    </AuthSplit>
  );
};
