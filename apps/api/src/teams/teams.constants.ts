import { teamRoleSchema } from './teams.validators';

// The roles of a team, in the order a form offers them: the closed list the dashboard reads.
export const TEAM_ROLES = teamRoleSchema.options;
