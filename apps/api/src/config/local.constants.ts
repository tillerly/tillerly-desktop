// Where the API listens, read before anything else — by prisma.config.ts too, which the Prisma CLI loads
// before any package is built: so this file imports nothing.

// The API listens on this machine only: it holds credentials and starts agents here.
export const LOCAL_HOST = '127.0.0.1';
// Its port when TILLERLY_PORT names none.
export const DEFAULT_PORT = 4100;
// The names of the loopback a Host may give (the local access policy, local-access.ts): the address
// the service listens on, and localhost.
export const LOOPBACK_NAMES: readonly string[] = [LOCAL_HOST, 'localhost'];
