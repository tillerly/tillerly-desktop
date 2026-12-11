import { DAY_MS } from '../common/common.constants';

// How long a password link stays open: one use, within 24 hours.
export const PASSWORD_LINK_TTL_MS = DAY_MS;

// The dashboard's page a password link opens, with the token after the #, which no server logs.
export const PASSWORD_PATH = '/password';

// The token's hash, as password_links.token_hash keeps it.
export const PASSWORD_LINK_HASH_ENCODING = 'base64url';
