import type { SignInBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { Field, FieldGroup, FieldLabel } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { PASSWORD_RESET_PATH } from '@/features/password-resets';
import { REGISTER_PATH } from '@/features/registrations';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { EMPTY_SIGN_IN, FIELD_ISSUES, parseSignIn, type SignInValues } from '../form';
import { nextPathOf } from '../next';
import { useSignIn } from '../queries';

// Where a person signs in (D115), on the two halves of the design (07-sign-in): their email and
// password, then back to the page they were sent away from. The refusal is the API's own sentence —
// the same for a wrong password and an email nobody has. Beside it: a forgotten password, reset by
// email, an account created alone (D174), and the invitation's line kept, so that an invited person
// does not register alone.
const LINK = 'text-primary underline-offset-4 hover:underline';

// The sign-in page, `/sign-in` (D115): an email and a password, refused by the form or the API
// beside them, then the page the person was sent away from.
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
          <Field>
            <div className="flex items-baseline justify-between gap-2">
              <FieldLabel htmlFor="sign-in-password">{t('password')}</FieldLabel>
              <Link to={PASSWORD_RESET_PATH} className={`text-sm ${LINK}`}>
                {t('forgotten')}
              </Link>
            </div>
            <PasswordInput
              id="sign-in-password"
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
          </Field>
        </FieldGroup>
        <BusyButton type="submit" className="w-full" busy={signIn.isPending}>
          {t('submit')}
        </BusyButton>
        <ErrorNotice error={signIn.error} />
        <p className="text-sm text-muted-foreground">
          {t('noAccount')}{' '}
          <Link to={REGISTER_PATH} className={LINK}>
            {t('createOne')}
          </Link>
        </p>
        <p className="text-sm text-muted-foreground">{t('invited')}</p>
      </form>
    </AuthSplit>
  );
};
