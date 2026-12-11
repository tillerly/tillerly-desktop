import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import { pairingRequestAnswerSchema } from '@tillerly/runner/protocol/runners/runners.validators';
import { TEST_DEV_PASSWORD } from '../common/test-config';
import type { DoorBodyOf } from './door-bodies';
import { proveDoors, secretDoor, type Party, type World } from './door-proofs';
import { runnersOf } from './runners';
import { Caller, madeSchema, type Answer } from './tenants';

// The doors a secret of its own opens: a password, a sign-in's cookie, an invitation's or a
// password link's token, a Runner's pairing secret and code. Its secret is its id, so it has no
// other's to be refused: a wrong, used or expired one is refused by the spec its row of doors.ts
// names. Here each is used with a secret of organization A's — the member's, or one an admin of A
// made —, and acts on nothing of organization B's: it answers none of B's ids and writes no row of
// B's; a secret that ends sign-ins or pairs a Runner ends none of the others' and revokes no other
// member's Runner.

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const PASSWORD = 'a password of the secrets audit';

// What the audit reads of a link made — an invitation's, a password link's —, and of /api/me.
const linkSchema = z.object({ url: z.string() });
const meSchema = z.object({ member: madeSchema });

// Where an invitation puts its person beside the organization: a team of it, with its role.
type Placement = Pick<DoorBodyOf<'POST /api/tenants/:tenantId/invitations'>, 'teamId' | 'teamRole'>;

const anonymousOf = ({ app }: World): Caller => new Caller(app, { cookie: '' });

const tokenOf = ({ url }: { url: string }): string => new URL(url).hash.slice(1);

const cookieOf = (answer: Answer): string => (answer.setCookie ?? '').split(';')[0] ?? '';

// The member's invitation into organization A, as a member, and into a team when placed in one.
const invitationOf = (
  { tenants }: World,
  email = `${unique('invited')}@acme.example`,
  placement: Placement = {},
) =>
  tenants.developer.caller.read(
    linkSchema,
    'POST /api/tenants/:tenantId/invitations',
    '/api/tenants/:tenantId/invitations',
    {
      email,
      organizationRole: 'member',
      ...placement,
    },
  );

// A new member of organization A, joined from the member's invitation: their member's id.
const newMemberOf = async (world: World): Promise<string> => {
  const joined = await anonymousOf(world).call(
    'POST /api/invitations/join',
    '/api/invitations/join',
    {
      token: tokenOf(await invitationOf(world)),
      name: unique('Member'),
      password: PASSWORD,
    },
  );
  const me = await new Caller(world.app, { cookie: cookieOf(joined) }).read(
    meSchema,
    'GET /api/me',
    '/api/me',
  );
  return me.member.id;
};

// A password link the member, an admin of A, makes for a new member of A.
const passwordLinkOf = async (world: World) => {
  const memberId = await newMemberOf(world);
  return world.tenants.developer.caller.read(
    linkSchema,
    'POST /api/tenants/:tenantId/members/:id/password-link',
    `/api/tenants/:tenantId/members/${memberId}/password-link`,
  );
};

// A Runner asking to be paired (D76): its code and its secret.
const pairingOf = (world: World) =>
  anonymousOf(world).read(
    pairingRequestAnswerSchema,
    'POST /api/runner/pairings',
    '/api/runner/pairings',
    {
      name: unique('machine'),
    },
  );

// A person who registered with the code sent to a new email of theirs, alone in their own
// tenant: their email.
const registeredOf = async (world: World): Promise<string> => {
  const email = `${unique('registered')}@acme.example`;
  await anonymousOf(world).ok('POST /api/registrations', '/api/registrations', {
    email,
    name: unique('Person'),
    password: PASSWORD,
  });
  await anonymousOf(world).ok('POST /api/registrations/verify', '/api/registrations/verify', {
    email,
    code: await world.app.mails.codeFor(email),
    password: PASSWORD,
  });
  return email;
};

// After a secret that ends sign-ins: every party is still signed in.
const everyoneSignedIn = async ({ tenants }: World): Promise<void> => {
  const statuses = await Promise.all(
    PARTIES.map(
      async (party) => (await tenants[party].caller.call('GET /api/me', '/api/me')).status,
    ),
  );
  expect(statuses).toEqual([200, 200, 200]);
};

proveDoors('secrets', [
  secretDoor({
    door: 'POST /api/sign-in',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: {
        path: '/api/sign-in',
        body: { email: world.tenants.developer.email, password: TEST_DEV_PASSWORD },
      },
    }),
  }),

  // The sign-in with no password (D185), on this hosted API: there is none — 404 before anything is
  // read —, and nothing of anybody's is answered or written.
  secretDoor({
    door: 'POST /api/sign-ins/local',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: { path: '/api/sign-ins/local', body: { secret: unique('secret') } },
    }),
    ownStatus: 404,
  }),

  // A sign-in of the member's of its own, which its cookie ends: theirs alone.
  secretDoor({
    door: 'DELETE /api/sign-in',
    arrange: async (world) => {
      const signedIn = await anonymousOf(world).call('POST /api/sign-in', '/api/sign-in', {
        email: world.tenants.developer.email,
        password: TEST_DEV_PASSWORD,
      });
      return {
        caller: new Caller(world.app, { cookie: cookieOf(signedIn) }),
        request: { path: '/api/sign-in' },
      };
    },
    after: everyoneSignedIn,
  }),

  secretDoor({
    door: 'POST /api/invitations/lookup',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: {
        path: '/api/invitations/lookup',
        body: { token: tokenOf(await invitationOf(world)) },
      },
    }),
  }),

  secretDoor({
    door: 'POST /api/invitations/join',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: {
        path: '/api/invitations/join',
        body: {
          token: tokenOf(await invitationOf(world)),
          name: unique('Joiner'),
          password: PASSWORD,
        },
      },
    }),
  }),

  // The teammate, a member of A, accepts the member's invitation into another team of A.
  secretDoor({
    door: 'POST /api/invitations/accept',
    arrange: async (world) => {
      const { developer, teammate } = world.tenants;
      const team = await developer.caller.read(
        madeSchema,
        'POST /api/tenants/:tenantId/teams',
        '/api/tenants/:tenantId/teams',
        {
          name: unique('Team'),
        },
      );
      const invited = await invitationOf(world, teammate.email, {
        teamId: team.id,
        teamRole: 'member',
      });
      return {
        caller: teammate.caller,
        request: { path: '/api/invitations/accept', body: { token: tokenOf(invited) } },
      };
    },
  }),

  secretDoor({
    door: 'POST /api/password-links/lookup',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: {
        path: '/api/password-links/lookup',
        body: { token: tokenOf(await passwordLinkOf(world)) },
      },
    }),
  }),

  // A new member's password set: their sign-ins ended, nobody else's.
  secretDoor({
    door: 'POST /api/password-links/use',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: {
        path: '/api/password-links/use',
        body: { token: tokenOf(await passwordLinkOf(world)), password: PASSWORD },
      },
    }),
    after: everyoneSignedIn,
  }),

  secretDoor({
    door: 'POST /api/runner/pairings',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: { path: '/api/runner/pairings', body: { name: unique('machine') } },
    }),
  }),

  // The member pairs a new Runner, replacing the one of their other machine, with the
  // teammate's and the stranger's paired: theirs answer still.
  secretDoor({
    door: 'PUT /api/runners/mine',
    arrange: async (world) => {
      await runnersOf(world);
      return {
        caller: world.tenants.developer.caller,
        request: {
          path: '/api/runners/mine',
          body: { code: (await pairingOf(world)).code, replace: true },
        },
      };
    },
    after: async (world) => {
      const { teammate, stranger } = await runnersOf(world);
      const statuses = await Promise.all(
        [teammate, stranger].map(
          async ({ caller }) =>
            (await caller.call('GET /api/runner/configuration', '/api/runner/configuration'))
              .status,
        ),
      );
      expect(statuses).toEqual([200, 200]);
    },
  }),

  // A Runner the member approved, claiming its token with its secret.
  secretDoor({
    door: 'POST /api/runner/pairings/claim',
    arrange: async (world) => {
      const { code, secret } = await pairingOf(world);
      await world.tenants.developer.caller.ok('PUT /api/runners/mine', '/api/runners/mine', {
        code,
        replace: true,
      });
      return {
        caller: anonymousOf(world),
        request: { path: '/api/runner/pairings/claim', body: { secret } },
      };
    },
  }),

  secretDoor({
    door: 'POST /api/registrations',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: {
        path: '/api/registrations',
        body: {
          email: `${unique('new')}@acme.example`,
          name: unique('Person'),
          password: PASSWORD,
        },
      },
    }),
  }),

  // A new email's code: the person, their own tenant and their sign-in made, nobody else's touched.
  secretDoor({
    door: 'POST /api/registrations/verify',
    arrange: async (world) => {
      const email = `${unique('new')}@acme.example`;
      await anonymousOf(world).ok('POST /api/registrations', '/api/registrations', {
        email,
        name: unique('Person'),
        password: PASSWORD,
      });
      return {
        caller: anonymousOf(world),
        request: {
          path: '/api/registrations/verify',
          body: { email, code: await world.app.mails.codeFor(email), password: PASSWORD },
        },
      };
    },
  }),

  secretDoor({
    door: 'POST /api/password-resets',
    arrange: async (world) => ({
      caller: anonymousOf(world),
      request: { path: '/api/password-resets', body: { email: await registeredOf(world) } },
    }),
  }),

  // A registered person's new password: their sign-ins ended, nobody else's.
  secretDoor({
    door: 'POST /api/password-resets/use',
    arrange: async (world) => {
      const email = await registeredOf(world);
      await anonymousOf(world).ok('POST /api/password-resets', '/api/password-resets', { email });
      return {
        caller: anonymousOf(world),
        request: {
          path: '/api/password-resets/use',
          body: { email, code: await world.app.mails.codeFor(email, 2), password: PASSWORD },
        },
      };
    },
    after: everyoneSignedIn,
  }),

  secretDoor({
    door: 'GET /api/runners/pairings/:code',
    arrange: async (world) => ({
      caller: world.tenants.developer.caller,
      request: { path: `/api/runners/pairings/${(await pairingOf(world)).code}` },
    }),
  }),
]);
