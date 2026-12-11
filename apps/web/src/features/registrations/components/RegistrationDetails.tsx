import type { RegistrationBody } from '@tillerly/contracts/registrations/registrations.types';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { SIGN_IN_PATH } from '@/features/sign-in';
import { useSchemaForm } from '@/lib/form/use-schema-form';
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
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<RegistrationBody, HTMLFormElement>(
    () => parseRegistration(values),
    (body) => register.mutate(body, { onSuccess: onSent }),
  );
  return (
    <AuthSplit title={t('title')} description={t('description')}>
      {/* noValidate: the contract's schema says what a field needs, in the feature's words. */}
      <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FieldGroup>
          <FormField label={t('name')}>
            {(id) => (
              <>
                <Input
                  id={id}
                  name="name"
                  autoComplete="name"
                  autoFocus
                  value={values.name}
                  onChange={(event) =>
                    onChange(registrationWith(values, { name: event.target.value }))
                  }
                  aria-invalid={invalid.has('name')}
                />
                <InvalidField field="name" invalid={invalid} issues={FIELD_ISSUES} />
              </>
            )}
          </FormField>
          <FormField label={t('email')}>
            {(id) => (
              <>
                <Input
                  id={id}
                  name="email"
                  type="email"
                  autoComplete="username"
                  value={values.email}
                  onChange={(event) =>
                    onChange(registrationWith(values, { email: event.target.value }))
                  }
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
                  autoComplete="new-password"
                  value={values.password}
                  onChange={(event) =>
                    onChange(registrationWith(values, { password: event.target.value }))
                  }
                  aria-invalid={invalid.has('password')}
                />
                <InvalidField field="password" invalid={invalid} issues={FIELD_ISSUES} />
              </>
            )}
          </FormField>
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
