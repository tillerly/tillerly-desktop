import type {
  JoinInvitationBody,
  InvitationOfferView,
} from '@tillerly/contracts/invitations/invitations.types';
import { joinInvitationBodySchema } from '@tillerly/contracts/invitations/invitations.validators';
import { PASSWORD_MIN_LENGTH } from '@tillerly/contracts/users/users.constants';
import { z } from 'zod';
import type { ViewerAccess } from '@/features/members';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';
import { JOIN_PATH } from '@/lib/pages/paths/invitations';

// What an invitation's link asks and sends (D115): the way the page offers — choose a password,
// accept, sign in first —, the path a sign-in brings the person back to, the join parsed by the
// contract's schema first, and the state that says the person joined.
//
// Once joined, the token leaves the address bar and the history: the page is replaced by one with no
// hash, which carries that the person joined.
export const JOINED_STATE = { joined: true } as const;

const joinedStateSchema = z.object({ joined: z.literal(true) });

export const isJoined = (state: unknown): boolean => joinedStateSchema.safeParse(state).success;

// What a link's invitation asks of the person (D115): an email with no account chooses a password and
// joins; one with an account accepts, once signed in, else signs in first — and is brought back here.
// While who is asking is read, the page waits; when it cannot be read, it says so: never "sign in" to
// a person who may be signed in.
export type JoinWay = 'choosePassword' | 'accept' | 'signIn' | 'whoIsAsking' | 'notRead';

// A super admin is never a member (D116): they may accept, and the API refuses it
// (SUPER_ADMIN_NOT_A_MEMBER), which the page says.
const WAY_OF_ACCESS: Record<ViewerAccess, JoinWay> = {
  pending: 'whoIsAsking',
  failed: 'notRead',
  signedOut: 'signIn',
  none: 'accept',
  organization: 'accept',
  team: 'accept',
  personal: 'accept',
  superAdmin: 'accept',
};

export const joinWayOf = (offer: InvitationOfferView, access: ViewerAccess): JoinWay =>
  offer.hasAccount ? WAY_OF_ACCESS[access] : 'choosePassword';

// The page the sign-in leads back to: this link, with its token, carried in the router's state only.
export const joinPathOf = (token: string): string => `${JOIN_PATH}#${token}`;

// What the person with no account types: their email is the invitation's.
export interface JoinValues {
  name: string;
  password: string;
}

export const EMPTY_JOIN: JoinValues = { name: '', password: '' };

export const parseJoin = (token: string, values: JoinValues): FormResult<JoinInvitationBody> =>
  parseWith(joinInvitationBodySchema, {
    token,
    name: values.name,
    password: values.password,
  });

export const PASSWORD_MIN = PASSWORD_MIN_LENGTH;

export const JOIN_FIELD_ISSUES: Record<keyof JoinValues, FieldIssue> = {
  name: { key: 'invitations:invalid.name' },
  password: { key: 'invitations:invalid.password', values: { min: PASSWORD_MIN_LENGTH } },
};
