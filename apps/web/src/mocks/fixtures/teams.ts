import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// The teams of the tests, typed by the contract. Imported by the tests only.

export const developmentTeam: TeamView = {
  id: 'team-dev',
  name: 'Development',
  members: [
    { memberId: 'member-ada', name: 'Ada', email: 'ada@acme.com', role: 'admin' },
    { memberId: 'member-bea', name: 'Bea', email: 'bea@acme.com', role: 'member' },
  ],
};

export const lendingTeam: TeamView = { id: 'team-lending', name: 'Lending', members: [] };
