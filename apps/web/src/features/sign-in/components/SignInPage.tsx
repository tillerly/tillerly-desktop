import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { Field, FieldGroup, FieldLabel } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { PASSWORD_RESET_PATH } from '@/lib/pages/paths/password-resets';
import { REGISTER_PATH } from '@/lib/pages/paths/registrations';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { EMPTY_SIGN_IN, FIELD_ISSUES, parseSignIn, type SignInValues } from '../form';
import { nextPathOf } from '../next';
import { useSignIn } from '../queries';

// Where a person signs in (D115), on the two halves of the design (07-sign-in): their email and
// password, then back to the page they were sent away from. The refusal is the API's own sentence —
// the same for a wrong password and an email nobody has. Beside it: a forgotten password, reset by
// email, an account created alone (D174), and the invitation's line kept, so that an invited person
// does not register alone.
const LINK = 'text-primary underline-offset-4 hover:underline';

// The password's control, which its label, in a row of its own, points at.
const PASSWORD_ID = 'sign-in-password';

// The sign-in page, `/sign-in` (D115): an email and a password, refused by the form or the API
// beside them, then the page the person was sent away from.
export const SignInPage = () => {
  const { t } = useTranslation('signIn');
  const { state } = useLocation();
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [values, setValues] = useState<SignInValues>(EMPTY_SIGN_IN);
  const form = useSchemaForm(
    () => parseSignIn(values),
    (body) =>
      signIn.mutate(body, { onSuccess: () => navigate(nextPathOf(state), { replace: true }) }),
    FIELD_ISSUES,
    signIn,
  );

  return (
    <AuthSplit title={t('title')} description={t('description')}>
      {/* noValidate: the contract's schema says what a field needs, in the feature's words. */}
      <form
        ref={form.fieldsRef}
        onSubmit={form.onSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
        <FieldGroup>
          <SchemaField form={form} name="email" label={t('email')}>
            {(control) => (
              <Input
                id={control.id}
                name={control.name}
                type="email"
                autoComplete="username"
                autoFocus
                value={values.email}
                onChange={(event) => {
                  const email = event.target.value;
                  setValues((current) => ({ email, password: current.password }));
                }}
                aria-invalid={control.invalid}
                aria-describedby={control.describedBy}
              />
            )}
          </SchemaField>
          <Field>
            <div className="flex items-baseline justify-between gap-2">
              <FieldLabel htmlFor={PASSWORD_ID}>{t('password')}</FieldLabel>
              <Link to={PASSWORD_RESET_PATH} className={`text-sm ${LINK}`}>
                {t('forgotten')}
              </Link>
            </div>
            {/* A bare field: its label shares a row with the forgotten password's link, so the
                control keeps the id that label points at. */}
            <SchemaField form={form} name="password">
              {(control) => (
                <PasswordInput
                  id={PASSWORD_ID}
                  name={control.name}
                  autoComplete="current-password"
                  value={values.password}
                  onChange={(event) => {
                    const password = event.target.value;
                    setValues((current) => ({ email: current.email, password }));
                  }}
                  aria-invalid={control.invalid}
                  aria-describedby={control.describedBy}
                />
              )}
            </SchemaField>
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
