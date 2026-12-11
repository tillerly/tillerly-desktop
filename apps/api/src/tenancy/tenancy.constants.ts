// The development seed's fixed ids (D33): the migrations that give the seed's person's existing
// rows an owner use the same ones.
export const DEVELOPMENT_SEED = {
  organizationId: 'organization-development',
  organizationName: 'Development',
  teamId: 'team-development',
  teamName: 'Development',
  userId: 'user-development',
  memberId: 'member-development',
} as const;
