// The members of the organization and who is asking (D50, D51): the roles the people pages say, and
// what a person of no organization, or of no team, is told. The Members tab of Settings › Teams is
// the teams bundle's.
export const members = {
  // A role in the organization or in a team.
  roles: {
    admin: 'Admin',
    member: 'Member',
  },
  gate: {
    noOrganizationTitle: 'Not in an organization yet',
    noOrganization:
      'You are not a member of an organization yet. Open the link of your invitation.',
    noTeamTitle: 'Not in a team yet',
    noTeam: 'You are in no team yet. Ask an admin of your organization to add you to one.',
    toTeams: 'See the teams',
    // GET /api/me failed: without it no page can tell the viewer's work from a colleague's.
    notReadTitle: 'Who you are could not be read',
    retry: 'Try again',
  },
} as const;
