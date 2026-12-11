import type {
  JoinInvitationBody,
  InvitationOfferView,
} from '@tillerly/contracts/invitations/invitations.types';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { organizationNameOf, useMe, viewerAccessOf } from '@/features/members';
import { SIGN_IN_PATH, signInStateOf } from '@/features/sign-in';
import { Button } from '@tillerly/ui/atoms/button';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { Async } from '@tillerly/ui/organisms/Async';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import {
  EMPTY_JOIN,
  isJoined,
  JOIN_FIELD_ISSUES,
  JOINED_STATE,
  joinPathOf,
  joinWayOf,
  PASSWORD_MIN,
  parseJoin,
  type JoinValues,
  type JoinWay,
} from '../join';
import { handsOff } from '@/lib/desktop/desktop';
import { tokenOfHash } from '@/lib/pages/link-token';
import { JoinHandOff } from './JoinHandOff';
import { ROOT_PATH } from '@/lib/pages/paths';
import { offerSentenceOf, offerTitleOf } from '../invitation-into';
import { useAcceptInvitation, useInvitationOffer, useJoinInvitation } from '../queries';
import type { MeView } from '@tillerly/contracts/members/members.types';

// Where the person is now, once read, and the way in: the root opens on what they reach (D51).
const JoinedTo = ({ me }: { me: MeView }) => {
  const { t } = useTranslation('invitations');
  return (
    <>
      <p className="text-sm">{t('join.joined', { organization: organizationNameOf(me) })}</p>
      <Button asChild className="w-full">
        <Link to={ROOT_PATH}>{t('join.open')}</Link>
      </Button>
    </>
  );
};

const Joined = () => {
  const { t } = useTranslation('invitations');
  const me = useMe();
  return (
    <AuthSplit title={t('join.title')} description={t('join.invited')}>
      <Async query={me}>{(viewer) => <JoinedTo me={viewer} />}</Async>
    </AuthSplit>
  );
};

// One link's token, accepted when the person — signed in with the invitation's email — says Join:
// opening a page never writes. Once accepted, the page is replaced by one without the token. The
// refusal is the API's own sentence.
const AcceptInvitation = ({ token }: JoinWayProps) => {
  const { t } = useTranslation('invitations');
  const accept = useAcceptInvitation();
  const navigate = useNavigate();
  return (
    <>
      <BusyButton
        className="w-full"
        busy={accept.isPending}
        onClick={() =>
          accept.mutate(token, {
            onSuccess: () => navigate({ hash: '' }, { replace: true, state: JOINED_STATE }),
          })
        }
      >
        {t('join.join')}
      </BusyButton>
      <ErrorNotice error={accept.error} />
    </>
  );
};

// The email has an account, and the browser is signed in as nobody: the sign-in, which brings the
// person back to this link (D115).
const SignInToJoin = ({ token }: JoinWayProps) => {
  const { t } = useTranslation('invitations');
  return (
    <>
      <p className="text-sm">{t('join.hasAccount')}</p>
      <Button asChild className="w-full">
        <Link to={SIGN_IN_PATH} state={signInStateOf(joinPathOf(token))}>
          {t('join.signInToJoin')}
        </Link>
      </Button>
    </>
  );
};

// The email has no account: the person chooses their name and a password, joins and is signed in,
// in one step (D115). The contract's schema first, then the API.
const JoinWithPassword = ({ token }: JoinWayProps) => {
  const { t } = useTranslation('invitations');
  const join = useJoinInvitation();
  const navigate = useNavigate();
  const [values, setValues] = useState<JoinValues>(EMPTY_JOIN);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<JoinInvitationBody, HTMLFormElement>(
    () => parseJoin(token, values),
    (body) =>
      join.mutate(body, {
        onSuccess: () => navigate({ hash: '' }, { replace: true, state: JOINED_STATE }),
      }),
  );

  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words.
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <FormField label={t('join.name')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="name"
                autoComplete="name"
                autoFocus
                value={values.name}
                onChange={(event) => {
                  const name = event.target.value;
                  setValues((current) => ({ name, password: current.password }));
                }}
                aria-invalid={invalid.has('name')}
              />
              <InvalidField field="name" invalid={invalid} issues={JOIN_FIELD_ISSUES} />
            </>
          )}
        </FormField>
        <FormField
          label={t('join.password')}
          description={t('join.passwordHint', { min: PASSWORD_MIN })}
        >
          {(id, describedBy) => (
            <>
              <PasswordInput
                id={id}
                name="password"
                autoComplete="new-password"
                aria-describedby={describedBy}
                value={values.password}
                onChange={(event) => {
                  const password = event.target.value;
                  setValues((current) => ({ name: current.name, password }));
                }}
                aria-invalid={invalid.has('password')}
              />
              <InvalidField field="password" invalid={invalid} issues={JOIN_FIELD_ISSUES} />
            </>
          )}
        </FormField>
      </FieldGroup>
      <BusyButton type="submit" className="w-full" busy={join.isPending}>
        {t('join.join')}
      </BusyButton>
      <ErrorNotice error={join.error} />
    </form>
  );
};

interface JoinWayProps {
  token: string;
  me: UseQueryResult<MeView>;
}

// Who is asking is still read: the way is not known yet.
const WhoIsAsking = () => <Loading />;

// Who is asking could not be read: the page cannot tell a person signed in from one who is not, so it
// says so, and reads it again on Try again.
const NotRead = ({ me }: JoinWayProps) => {
  const { t } = useTranslation('members');
  return (
    <>
      <ErrorNotice error={me.error} />
      <Button className="w-fit" variant="outline" onClick={() => void me.refetch()}>
        {t('gate.retry')}
      </Button>
    </>
  );
};

const JOIN_WAYS: Record<JoinWay, ComponentType<JoinWayProps>> = {
  choosePassword: JoinWithPassword,
  accept: AcceptInvitation,
  signIn: SignInToJoin,
  whoIsAsking: WhoIsAsking,
  notRead: NotRead,
};

// The way the invitation asks of this person, once it is read.
const JoinWayOf = ({ offer, token, me }: JoinWayProps & { offer: InvitationOfferView }) => {
  const Way = JOIN_WAYS[joinWayOf(offer, viewerAccessOf(me))];
  return <Way token={token} me={me} />;
};

// One link's invitation, read by its token before anything is asked, and who is asking beside it;
// the page says what the invitation offers once read, and what failed when it cannot be — on the two
// halves of Sign in (07-sign-in).
const JoinWith = ({ token }: { token: string }) => {
  const offer = useInvitationOffer(token);
  const me = useMe();
  return (
    <AuthSplit title={offerTitleOf(offer.data)} description={offerSentenceOf(offer.data)}>
      <Async query={offer}>{(read) => <JoinWayOf token={token} me={me} offer={read} />}</Async>
    </AuthSplit>
  );
};

// What an invitation's link opens (D42, D53): the token after the #, which no server logs. Each
// link's token is a page of its own, so a second link in the same tab asks again. On the hosted
// dashboard, outside Tillerly Desktop, the link is handed to the application (D180).
export const JoinPage = () => {
  const { t } = useTranslation('invitations');
  const { hash, state } = useLocation();
  const token = tokenOfHash(hash);
  if (isJoined(state)) {
    return <Joined />;
  }
  if (token === null) {
    return <AuthSplit title={t('join.title')} description={t('join.noToken')} />;
  }
  if (handsOff()) {
    return <JoinHandOff key={token} token={token} />;
  }
  return <JoinWith key={token} token={token} />;
};
