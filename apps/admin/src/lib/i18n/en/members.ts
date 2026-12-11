// Who is asking, and the roles a registry says (D50, D116).
export const members = {
  // A role in the organization or in a team.
  roles: {
    admin: 'Admin',
    member: 'Member',
  },
  gate: {
    // GET /api/me failed: without it the panel cannot tell a super admin from anyone else.
    notReadTitle: 'Who you are could not be read',
    retry: 'Try again',
  },
} as const;
