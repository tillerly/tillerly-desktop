// The development seed's fixed ids (D33): every start asks for the rows by these ids and creates only
// those missing, so that the seed is written once and found again by each start after it.
export const DEVELOPMENT_SEED = {
  organizationId: 'organization-development',
  organizationName: 'Development',
  teamId: 'team-development',
  teamName: 'Development',
  userId: 'user-development',
  memberId: 'member-development',
} as const;
