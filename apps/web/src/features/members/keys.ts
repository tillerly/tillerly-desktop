import type { QueryKey } from '@tanstack/react-query';
import { inTenant } from '@/lib/query/tenant-key';

// The organization's people — the members, the teams, the invitations — under one prefix in the
// tenant shown, since a change of one changes the others (a member put in a team changes their
// teams). The teams and the invitations hang their keys under it too.
export const peopleKeys = {
  get all() {
    return inTenant(['people']);
  },
};

// Who is asking is the person's, the same in every tenant (`GET /api/me`, no twin in a tenant): its
// key has none.
const ME: QueryKey = ['me'];

export const membersKeys = {
  me: ME,
  get members() {
    return inTenant(['people', 'members']);
  },
};

// What every write of the people changes: all of them, and who is asking (their role, their teams).
export const peopleWrites = (): readonly QueryKey[] => [peopleKeys.all, membersKeys.me];
