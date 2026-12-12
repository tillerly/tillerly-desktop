import { onE2eDatabase } from '../../stack/database';
import type { Membership, TeamStay } from './support.interface';

// What the specs read of a person's teams and tenants in the database: their stays in a team
// (D151), and the tenants they are a member of (D174).
//
// The stays of a person in a team, by the team's name and the person's email, oldest first (D151): a
// member taken out keeps a closed row, put back gets an open one.
export const staysInTeam = (teamName: string, email: string): Promise<TeamStay[]> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<TeamStay>(
      `SELECT team_members.left_at IS NOT NULL AS left
         FROM team_members
         JOIN teams ON teams.id = team_members.team_id
         JOIN members ON members.id = team_members.member_id
         JOIN users ON users.id = members.user_id
        WHERE teams.name = $1 AND users.email = $2
        ORDER BY team_members.joined_at`,
      [teamName, email],
    );
    return rows;
  });

// The tenants a person is a member of, by their email (D174): their kind and their member's role,
// an organization's first — what a person who joined from an invitation has.
export const membershipsOf = (email: string): Promise<Membership[]> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<Membership>(
      `SELECT members.tenant_kind AS kind, members.role
         FROM members
         JOIN users ON users.id = members.user_id
         JOIN tenants ON tenants.id = members.tenant_id AND tenants.kind = members.tenant_kind
        WHERE users.email = $1
        ORDER BY members.tenant_kind DESC`,
      [email],
    );
    return rows;
  });
