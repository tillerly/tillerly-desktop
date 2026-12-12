// A page of the frame is under the tenant the person works in: /t/<tenantId>/<page>. A link a
// spec reads is asserted as its page in any tenant of the person's — the one the frame shows —,
// never as the path from the root it had before.
const SPECIAL = /[.*+?^${}()|[\]\\]/g;

const escaped = (page: string): string => page.replace(SPECIAL, '\\$&');

// A page of the frame as a spec asserts it, under any tenant of the person's: its path
// (`inATenant`) and its whole URL (`inATenantUrl`).
export const inATenant = (page: string): RegExp => new RegExp(`^/t/[^/]+${escaped(page)}$`);

// The same page as a whole URL, as the page's address reads it.
export const inATenantUrl = (page: string): RegExp => new RegExp(`/t/[^/]+${escaped(page)}$`);
