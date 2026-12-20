import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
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
  const form = useSchemaForm(
    () => parseResetEmail(email),
    (body) => ask.mutate(body, { onSuccess: onSent }),
    EMAIL_ISSUES,
    ask,
  );
  return (
    <AuthSplit title={t('title')} description={t('description')}>
      <form
        ref={form.fieldsRef}
        onSubmit={form.onSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
        <SchemaField form={form} name="email" label={t('email')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              type="email"
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(event) => onChange(event.target.value)}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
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
