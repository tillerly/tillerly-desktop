import { DAY_MS } from '../common/common.constants';

// How long a password link stays open: one use, within 24 hours.
export const PASSWORD_LINK_TTL_MS = DAY_MS;

// The dashboard's page a password link opens, with the token after the #, which no server logs.
export const PASSWORD_PATH = '/password';

// The token's hash, as password_links.token_hash keeps it.
export const PASSWORD_LINK_HASH_ENCODING = 'base64url';

// A person's password link (D115): /api/password-links, its lookup and its use — which begins a
// sign-in (D175).
export const PASSWORD_LINKS_PATH = 'password-links';
export const PASSWORD_LINK_ROUTES = { lookup: 'lookup', use: 'use' } as const;
