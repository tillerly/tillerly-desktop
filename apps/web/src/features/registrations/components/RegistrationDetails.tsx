import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import {
  FIELD_ISSUES,
  parseRegistration,
  registrationWith,
  type RegistrationValues,
} from '../form';
import { useRegister } from '../queries';

interface RegistrationDetailsProps {
  values: RegistrationValues;
  onChange: (values: RegistrationValues) => void;
  onSent: () => void;
}

// The first step of a registration: a name, an email and a password, then the code is sent.
export const RegistrationDetails = ({ values, onChange, onSent }: RegistrationDetailsProps) => {
  const { t } = useTranslation('registrations');
  const register = useRegister();
  const form = useSchemaForm(
    () => parseRegistration(values),
    (body) => register.mutate(body, { onSuccess: onSent }),
    FIELD_ISSUES,
    register,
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
          <SchemaField form={form} name="name" label={t('name')}>
            {(control) => (
              <Input
                id={control.id}
                name={control.name}
                autoComplete="name"
                autoFocus
                value={values.name}
                onChange={(event) =>
                  onChange(registrationWith(values, { name: event.target.value }))
                }
                aria-invalid={control.invalid}
                aria-describedby={control.describedBy}
              />
            )}
          </SchemaField>
          <SchemaField form={form} name="email" label={t('email')}>
            {(control) => (
              <Input
                id={control.id}
                name={control.name}
                type="email"
                autoComplete="username"
                value={values.email}
                onChange={(event) =>
                  onChange(registrationWith(values, { email: event.target.value }))
                }
                aria-invalid={control.invalid}
                aria-describedby={control.describedBy}
              />
            )}
          </SchemaField>
          <SchemaField form={form} name="password" label={t('password')}>
            {(control) => (
              <PasswordInput
                id={control.id}
                name={control.name}
                autoComplete="new-password"
                value={values.password}
                onChange={(event) =>
                  onChange(registrationWith(values, { password: event.target.value }))
                }
                aria-invalid={control.invalid}
                aria-describedby={control.describedBy}
              />
            )}
          </SchemaField>
        </FieldGroup>
        <BusyButton type="submit" className="w-full" busy={register.isPending}>
          {t('submit')}
        </BusyButton>
        <ErrorNotice error={register.error} />
        <p className="text-sm text-muted-foreground">
          {t('haveAccount')}{' '}
          <Link to={SIGN_IN_PATH} className="text-primary underline-offset-4 hover:underline">
            {t('signIn')}
          </Link>
        </p>
      </form>
    </AuthSplit>
  );
};
