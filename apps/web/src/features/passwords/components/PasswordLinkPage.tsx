import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { Async } from '@tillerly/ui/organisms/Async';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { handsOff } from '@/lib/desktop/desktop';
import { tokenOfHash } from '@/lib/pages/link-token';
import { PasswordHandOff } from './PasswordHandOff';
import { ROOT_PATH } from '@/lib/pages/paths';
import type {
  UsePasswordLinkBody,
  PasswordLinkOfferView,
} from '@tillerly/contracts/password-links/password-links.types';
import {
  EMPTY_LINK_PASSWORD,
  LINK_FIELD_ISSUES,
  PASSWORD_MIN,
  parseLinkPassword,
  type LinkPasswordValues,
} from '../form';
import { usePasswordLinkOffer, useSetPasswordFromLink } from '../queries';

interface LinkProps {
  token: string;
  offer: PasswordLinkOfferView;
}

// The new password only: the link says whose it is. Once set, the person is signed in and the
// root opens on what they reach; the token leaves the address bar with the page.
const NewPasswordForm = ({ token, offer }: LinkProps) => {
  const { t } = useTranslation('passwords');
  const setPassword = useSetPasswordFromLink();
  const navigate = useNavigate();
  const [values, setValues] = useState<LinkPasswordValues>(EMPTY_LINK_PASSWORD);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<UsePasswordLinkBody, HTMLFormElement>(
    () => parseLinkPassword(token, values),
    (body) => setPassword.mutate(body, { onSuccess: () => navigate(ROOT_PATH, { replace: true }) }),
  );

  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words.
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-sm">{t('link.for', { email: offer.email })}</p>
      <FieldGroup>
        <FormField label={t('link.password')} description={t('link.hint', { min: PASSWORD_MIN })}>
          {(id, describedBy) => (
            <>
              <PasswordInput
                id={id}
                name="password"
                autoComplete="new-password"
                autoFocus
                aria-describedby={describedBy}
                value={values.password}
                onChange={(event) => setValues({ password: event.target.value })}
                aria-invalid={invalid.has('password')}
              />
              <InvalidField field="password" invalid={invalid} issues={LINK_FIELD_ISSUES} />
            </>
          )}
        </FormField>
      </FieldGroup>
      <BusyButton type="submit" className="w-full" busy={setPassword.isPending}>
        {t('link.submit')}
      </BusyButton>
      <ErrorNotice error={setPassword.error} />
    </form>
  );
};

// One link, read by its token before anything is asked: an expired or used one says so (the API's
// sentence), and asks for a new one.
const LinkWith = ({ token }: { token: string }) => {
  const offer = usePasswordLinkOffer(token);
  return <Async query={offer}>{(read) => <NewPasswordForm token={token} offer={read} />}</Async>;
};

// What a password link opens: the token after the #, which no server logs. Each link's token is a
// page of its own, on the two halves of Sign in (07-sign-in). On the hosted dashboard, outside
// Tillerly Desktop, the link is handed to the application (D180).
export const PasswordLinkPage = () => {
  const { t } = useTranslation('passwords');
  const token = tokenOfHash(useLocation().hash);
  if (token === null) {
    return <AuthSplit title={t('link.title')} description={t('link.noToken')} />;
  }
  if (handsOff()) {
    return <PasswordHandOff key={token} token={token} />;
  }
  return (
    <AuthSplit title={t('link.title')} description={t('link.description')}>
      <LinkWith key={token} token={token} />
    </AuthSplit>
  );
};
