import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import type { DoorBodyOf } from './door-bodies';
import { idDoor, ownDoor, proveDoors, type Party, type World } from './door-proofs';
import { Caller, type Person } from './tenants';

// The people of an organization: its teams, members and invitations (D41, D50, D74), and who is
// asking (me, their password). Every team, member and invitation of another organization is not
// found (D40); a door changing or deactivating a member is tried on a member made for the case, so
// that each case has its own.

const PASSWORD = 'a password of the people audit';

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const emailOf = (party: Party): string =>
  `${unique('person')}@${party === 'stranger' ? 'globex' : 'acme'}.example`;

// What the audit reads of an invitation made, of a team made, of /api/me.
const invitedSchema = z.object({
  invitation: z.object({ id: z.string(), email: z.string() }),
  url: z.string(),
});
const teamSchema = z.object({ id: z.string(), name: z.string() });
const meSchema = z.object({ member: z.object({ id: z.string() }) });

// A week of Outcomes, read by day in UTC.
const OUTCOMES_WEEK = 'from=2026-11-16&to=2026-11-22&bucket=day&tz=UTC';

type Invited = z.infer<typeof invitedSchema>;
type TeamAnswer = z.infer<typeof teamSchema>;

// Where an invitation puts its person, as its body says: the organization alone, or its admin's team
// too.
type Placement = Pick<DoorBodyOf<'POST /api/tenants/:tenantId/invitations'>, 'teamId' | 'teamRole'>;

const INTO: Record<'organization' | 'team', (admin: Person) => Placement> = {
  organization: () => ({}),
  team: (admin) => ({ teamId: admin.teamId, teamRole: 'member' }),
};

type Into = keyof typeof INTO;

// An open invitation the party's admin makes into their organization, as a member.
const invitationOf = async (
  { tenants }: World,
  party: 'developer' | 'stranger',
  into: Into = 'organization',
): Promise<Invited> => {
  const admin = tenants[party];
  return admin.caller.read(
    invitedSchema,
    'POST /api/tenants/:tenantId/invitations',
    '/api/tenants/:tenantId/invitations',
    {
      email: emailOf(party),
      organizationRole: 'member',
      ...INTO[into](admin),
    },
  );
};

// A new member of the party's organization, as a person with no account joins from the link of their
// invitation (D115): their member's id.
const memberOf = async (
  world: World,
  party: 'developer' | 'stranger',
  into: Into = 'organization',
): Promise<string> => {
  const { url } = await invitationOf(world, party, into);
  const anonymous = new Caller(world.app, { cookie: '' });
  const joined = await anonymous.call('POST /api/invitations/join', '/api/invitations/join', {
    token: new URL(url).hash.slice(1),
    name: unique('Member'),
    password: PASSWORD,
  });
  if (joined.status !== 200) {
    throw new Error(`Joining answered ${joined.status}`);
  }
  const cookie = (joined.setCookie ?? '').split(';')[0] ?? '';
  const me = await new Caller(world.app, { cookie }).read(meSchema, 'GET /api/me', '/api/me');
  return me.member.id;
};

// A new member of each organization, in its admin's team when told.
const membersOf = async (world: World, into: Into = 'organization') => ({
  own: await memberOf(world, 'developer', into),
  stranger: await memberOf(world, 'stranger', into),
});

// A new team of the party's organization.
const teamOf = async ({ tenants }: World, party: 'developer' | 'stranger'): Promise<TeamAnswer> =>
  tenants[party].caller.read(
    teamSchema,
    'POST /api/tenants/:tenantId/teams',
    '/api/tenants/:tenantId/teams',
    { name: unique('Team') },
  );

const teamsOf = async (world: World) => ({
  own: await teamOf(world, 'developer'),
  stranger: await teamOf(world, 'stranger'),
});

const invitationsOf = async (world: World) => ({
  own: await invitationOf(world, 'developer'),
  stranger: await invitationOf(world, 'stranger'),
});

const idsOf = ({ memberId, tenantId, userId, teamId }: Person): string[] => [
  memberId,
  tenantId,
  userId,
  teamId,
];

// A name the stranger's organization has for a team: free in the caller's (D50), as each organization
// names its teams.
const renamedToTheStrangersName = (() => {
  let name = '';
  return idDoor({
    door: 'PATCH /api/tenants/:tenantId/teams/:id',
    arrange: async (world) => {
      const teams = await teamsOf(world);
      name = teams.stranger.name;
      return { own: { id: teams.own.id }, stranger: { id: teams.stranger.id } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/teams/${id}`, body: { name } }),
  });
})();

const createdWithTheStrangersName = (() => {
  let name = '';
  return ownDoor({
    door: 'POST /api/tenants/:tenantId/teams',
    arrange: async (world) => {
      const team = await teamOf(world, 'stranger');
      name = team.name;
      return { own: [name], others: [team.id] };
    },
    request: () => ({ path: '/api/tenants/:tenantId/teams', body: { name } }),
  });
})();

// An email the stranger's organization has an open invitation for: free in the caller's, whose
// invitations are unique by organization and email.
const invitedWhomTheStrangerInvited = (() => {
  let email = '';
  return ownDoor({
    door: 'POST /api/tenants/:tenantId/invitations',
    arrange: async (world) => {
      const { invitation } = await invitationOf(world, 'stranger');
      email = invitation.email;
      return { own: [email], others: [invitation.id] };
    },
    request: () => ({
      path: '/api/tenants/:tenantId/invitations',
      body: { email, organizationRole: 'member' },
    }),
  });
})();

proveDoors('people', [
  ownDoor({
    door: 'GET /api/me',
    arrange: ({ tenants }) =>
      Promise.resolve({
        own: idsOf(tenants.developer),
        others: [tenants.stranger.email, tenants.teammate.email],
      }),
    request: () => ({ path: '/api/me' }),
  }),
  // The password changed to the one it was, so that it stays the member's: a second sign-in of
  // theirs is ended by it, and none of the others'.
  ownDoor({
    door: 'POST /api/me/password',
    arrange: async ({ app }) => {
      await new Caller(app, { cookie: '' }).ok('POST /api/sign-in', '/api/sign-in', {
        email: app.config.devUserEmail,
        password: TEST_DEV_PASSWORD,
      });
      return { own: [], others: [] };
    },
    request: () => ({
      path: '/api/me/password',
      body: { current: TEST_DEV_PASSWORD, password: TEST_DEV_PASSWORD },
    }),
  }),

  ownDoor({
    door: 'GET /api/tenants/:tenantId/teams',
    arrange: async (world) => {
      const teams = await teamsOf(world);
      const { tenants } = world;
      return {
        own: [teams.own.id, tenants.developer.teamId, tenants.teammate.memberId],
        others: [
          teams.stranger.id,
          tenants.stranger.email,
          await memberOf(world, 'stranger', 'team'),
        ],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/teams' }),
  }),
  ownDoor({
    door: 'POST /api/tenants/:tenantId/teams',
    request: () => ({ path: '/api/tenants/:tenantId/teams', body: { name: unique('Team') } }),
  }),
  createdWithTheStrangersName,
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/teams/:id',
    arrange: async (world) => {
      const teams = await teamsOf(world);
      return { own: { id: teams.own.id }, stranger: { id: teams.stranger.id } };
    },
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/teams/${id}`,
      body: { name: unique('Renamed') },
    }),
  }),
  renamedToTheStrangersName,
  // Both ids from the path: the stranger's team and member, or the stranger's team with the caller's
  // member, are not found as missing ones are.
  idDoor({
    door: 'PUT /api/tenants/:tenantId/teams/:id/members/:memberId',
    arrange: async (world) => {
      const members = await membersOf(world);
      const { developer, stranger } = world.tenants;
      return {
        own: { id: developer.teamId, memberId: members.own },
        stranger: { id: stranger.teamId, memberId: members.stranger },
        crossed: [{ id: stranger.teamId, memberId: members.own }],
      };
    },
    request: ({ id, memberId }) => ({
      path: `/api/tenants/:tenantId/teams/${id}/members/${memberId}`,
      body: { role: 'member' },
    }),
  }),
  // The member's id alone, into the caller's own team: the stranger's member is not found as a
  // missing one is.
  idDoor({
    door: 'PUT /api/tenants/:tenantId/teams/:id/members/:memberId',
    arrange: async (world) => {
      const members = await membersOf(world);
      return { own: { memberId: members.own }, stranger: { memberId: members.stranger } };
    },
    request: ({ memberId }, { tenants }) => ({
      path: `/api/tenants/:tenantId/teams/${tenants.developer.teamId}/members/${memberId}`,
      body: { role: 'member' },
    }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/teams/:id/members/:memberId',
    arrange: async (world) => {
      const members = await membersOf(world, 'team');
      const { developer, stranger } = world.tenants;
      return {
        own: { id: developer.teamId, memberId: members.own },
        stranger: { id: stranger.teamId, memberId: members.stranger },
        crossed: [{ id: stranger.teamId, memberId: members.own }],
      };
    },
    request: ({ id, memberId }) => ({
      path: `/api/tenants/:tenantId/teams/${id}/members/${memberId}`,
    }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/teams/:id/members/:memberId',
    arrange: async (world) => {
      const members = await membersOf(world, 'team');
      return { own: { memberId: members.own }, stranger: { memberId: members.stranger } };
    },
    request: ({ memberId }, { tenants }) => ({
      path: `/api/tenants/:tenantId/teams/${tenants.developer.teamId}/members/${memberId}`,
    }),
  }),

  ownDoor({
    door: 'GET /api/tenants/:tenantId/members',
    arrange: async (world) => {
      const { tenants } = world;
      const members = await membersOf(world);
      return {
        own: [tenants.developer.memberId, tenants.teammate.memberId, members.own],
        others: [members.stranger, tenants.stranger.email],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/members' }),
  }),
  ownDoor({
    door: 'GET /api/tenants/:tenantId/members/activity',
    arrange: async (world) => {
      const { tenants } = world;
      const members = await membersOf(world);
      return {
        own: [tenants.developer.memberId, tenants.teammate.memberId, members.own],
        others: [members.stranger, tenants.stranger.memberId],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/members/activity' }),
  }),
  // The member's own figures name nobody; a team's, or a member's, are of their organization's, another
  // organization's not found.
  ownDoor({
    door: 'GET /api/tenants/:tenantId/outcomes',
    arrange: async () => ({ own: [], others: [] }),
    request: () => ({ path: `/api/tenants/:tenantId/outcomes?scope=member&${OUTCOMES_WEEK}` }),
  }),
  // A team's: an organization's alone, so not tried in a person's own tenant.
  idDoor({
    door: 'GET /api/tenants/:tenantId/outcomes',
    arrange: async ({ tenants }) => ({
      own: { team: tenants.developer.teamId },
      stranger: { team: tenants.stranger.teamId },
    }),
    request: ({ team }) => ({
      path: `/api/tenants/:tenantId/outcomes?scope=team&id=${team}&${OUTCOMES_WEEK}`,
    }),
    acrossTenants: false,
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/outcomes',
    arrange: async ({ tenants }) => ({
      own: { member: tenants.teammate.memberId },
      stranger: { member: tenants.stranger.memberId },
    }),
    request: ({ member }) => ({
      path: `/api/tenants/:tenantId/outcomes?scope=member&id=${member}&${OUTCOMES_WEEK}`,
    }),
  }),
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/members/:id/role',
    arrange: async (world) => {
      const members = await membersOf(world);
      return { own: { id: members.own }, stranger: { id: members.stranger } };
    },
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/members/${id}/role`,
      body: { role: 'admin' },
    }),
  }),
  // The stranger is the last admin of their organization: made a member, the write would be refused
  // as the last admin's (D38) if it reached their row.
  idDoor({
    door: 'PATCH /api/tenants/:tenantId/members/:id/role',
    arrange: async (world) => ({
      own: { id: await memberOf(world, 'developer') },
      stranger: { id: world.tenants.stranger.memberId },
    }),
    request: ({ id }) => ({
      path: `/api/tenants/:tenantId/members/${id}/role`,
      body: { role: 'member' },
    }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/members/:id/deactivation',
    arrange: async (world) => ({
      own: { id: world.tenants.teammate.memberId },
      stranger: { id: await memberOf(world, 'stranger') },
    }),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/members/${id}/deactivation` }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/members/:id/deactivate',
    arrange: async (world) => {
      const members = await membersOf(world, 'team');
      return { own: { id: members.own }, stranger: { id: members.stranger } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/members/${id}/deactivate` }),
  }),
  // The stranger, the last admin of their organization: deactivated, they would be refused as the
  // last admin (D38) if the write reached their row.
  idDoor({
    door: 'POST /api/tenants/:tenantId/members/:id/deactivate',
    arrange: async (world) => ({
      own: { id: await memberOf(world, 'developer') },
      stranger: { id: world.tenants.stranger.memberId },
    }),
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/members/${id}/deactivate` }),
  }),
  idDoor({
    door: 'POST /api/tenants/:tenantId/members/:id/password-link',
    arrange: async (world) => {
      const members = await membersOf(world);
      return { own: { id: members.own }, stranger: { id: members.stranger } };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/members/${id}/password-link` }),
  }),

  ownDoor({
    door: 'GET /api/tenants/:tenantId/invitations',
    arrange: async (world) => {
      const invitations = await invitationsOf(world);
      return {
        own: [invitations.own.invitation.id, invitations.own.invitation.email],
        others: [invitations.stranger.invitation.id, invitations.stranger.invitation.email],
      };
    },
    request: () => ({ path: '/api/tenants/:tenantId/invitations' }),
  }),
  invitedWhomTheStrangerInvited,
  // A member of the stranger's organization is no member of the caller's: invited, not refused as one.
  ownDoor({
    door: 'POST /api/tenants/:tenantId/invitations',
    arrange: ({ tenants }) => Promise.resolve({ own: [tenants.stranger.email], others: [] }),
    request: ({ tenants }) => ({
      path: '/api/tenants/:tenantId/invitations',
      body: { email: tenants.stranger.email, organizationRole: 'member' },
    }),
  }),
  // The team named in the body: the stranger's is not found as a missing one is.
  idDoor({
    door: 'POST /api/tenants/:tenantId/invitations',
    arrange: ({ tenants }) =>
      Promise.resolve({
        own: { teamId: tenants.developer.teamId },
        stranger: { teamId: tenants.stranger.teamId },
      }),
    request: ({ teamId }) => ({
      path: '/api/tenants/:tenantId/invitations',
      body: { email: emailOf('developer'), organizationRole: 'member', teamId, teamRole: 'member' },
    }),
  }),
  idDoor({
    door: 'GET /api/tenants/:tenantId/invitations/:id/link',
    arrange: async (world) => {
      const invitations = await invitationsOf(world);
      return {
        own: { id: invitations.own.invitation.id },
        stranger: { id: invitations.stranger.invitation.id },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/invitations/${id}/link` }),
  }),
  idDoor({
    door: 'DELETE /api/tenants/:tenantId/invitations/:id',
    arrange: async (world) => {
      const invitations = await invitationsOf(world);
      return {
        own: { id: invitations.own.invitation.id },
        stranger: { id: invitations.stranger.invitation.id },
      };
    },
    request: ({ id }) => ({ path: `/api/tenants/:tenantId/invitations/${id}` }),
  }),
]);
