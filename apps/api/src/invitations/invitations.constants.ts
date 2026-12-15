import { DAY_MS } from '../common/common.constants';
// How long an invitation stays open (D42).
export const INVITATION_TTL_MS = 7 * DAY_MS;

// The dashboard's page an invitation's link opens, with the token after the #, which no server
// logs.
export const JOIN_PATH = '/join';

// An invitation's link (D115): /api/invitations, its lookup, the join that begins a sign-in (D175)
// and its acceptance.
export const INVITATIONS_PATH = 'invitations';
export const INVITATION_ROUTES = { lookup: 'lookup', join: 'join', accept: 'accept' } as const;
