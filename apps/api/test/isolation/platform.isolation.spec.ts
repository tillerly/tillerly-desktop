import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { TEST_PLATFORM_TOKEN } from '../common/test-config';
import { platformDoor, proveDoors, type CallerOf, type World } from './door-proofs';
import { Caller } from './tenants';

// The platform (D114, D116): the super admins', across the organizations by design. Every person of
// an organization — `developer`, an admin of A; `teammate`, a member of A; `stranger`, the admin
// of B — is refused each of its routes and changes nothing. The control panel's routes admit a
// super admin signed in from the dashboard; those that make super admins, the platform's token alone,
// from the server, and refuse a super admin's sign-in. A row of one organization named under another's
// id is not found.

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const PASSWORD = 'a password of the platform audit';

// What the audit reads of a super admin made, of an invitation made.
const madeSuperAdminSchema = z.object({
  superAdmin: z.object({ id: z.string() }),
  url: z.string(),
});
const invitedSchema = z.object({ invitation: z.object({ id: z.string() }), url: z.string() });

// The platform's token, from the server itself (D114).
const platformOf = ({ app }: World): Caller => new Caller(app, { bearer: TEST_PLATFORM_TOKEN });

const asPlatform: CallerOf = (world) => Promise.resolve(platformOf(world));

// A super admin the platform makes: their user's id, and the link of their password.
const madeSuperAdmin = (world: World) =>
  platformOf(world).read(
    madeSuperAdminSchema,
    'POST /api/platform/super-admins',
    '/api/platform/super-admins',
    { email: `${unique('root')}@platform.example`, name: 'Root' },
  );

const signedIn = new WeakMap<World, Promise<Caller>>();

// A super admin signed in from the dashboard online, through the server's proxy, with the password
// their link set: made once for the file.
const asSuperAdmin: CallerOf = (world) => {
  const caller =
    signedIn.get(world) ??
    (async () => {
      const { url } = await madeSuperAdmin(world);
      const anonymous = new Caller(world.app, { cookie: '' });
      const used = await anonymous.call('POST /api/password-links/use', '/api/password-links/use', {
        token: new URL(url).hash.slice(1),
        password: PASSWORD,
      });
      const cookie = (used.setCookie ?? '').split(';')[0] ?? '';
      return new Caller(world.app, { cookie }).throughProxy();
    })();
  signedIn.set(world, caller);
  return caller;
};

// An invitation the platform makes into the organization: its id.
const platformInvitationOf = async (world: World, tenantId: string): Promise<string> =>
  (
    await platformOf(world).read(
      invitedSchema,
      'POST /api/platform/organizations/:organizationId/invitations',
      `/api/platform/organizations/${tenantId}/invitations`,
      { email: `${unique('invited')}@platform.example`, organizationRole: 'admin' },
    )
  ).invitation.id;

// A built-in block the platform makes: its id.
const builtinBlockOf = async (world: World): Promise<string> => {
  const id = unique('block');
  await platformOf(world).ok('POST /api/platform/prompt-blocks', '/api/platform/prompt-blocks', {
    id,
    name: id,
    description: 'A block of the audit.',
    actors: ['resolver'],
    text: 'Audit it.',
  });
  return id;
};

// An invitation of the platform's into each organization: A's named under A, and B's under A.
const invitationsOf = async (world: World) => {
  const { developer, stranger } = world.tenants;
  const own = await platformInvitationOf(world, developer.tenantId);
  const strangers = await platformInvitationOf(world, stranger.tenantId);
  return {
    own: { tenantId: developer.tenantId, invitationId: own },
    crossed: [{ tenantId: developer.tenantId, invitationId: strangers }],
  };
};

proveDoors('platform', [
  platformDoor({
    door: 'POST /api/platform/organizations',
    admitted: asSuperAdmin,
    arrange: async () => ({ own: {} }),
    request: () => ({ path: '/api/platform/organizations', body: { name: unique('Initech') } }),
  }),

  platformDoor({
    door: 'GET /api/platform/organizations',
    admitted: asSuperAdmin,
    arrange: async () => ({ own: {} }),
    request: () => ({ path: '/api/platform/organizations' }),
  }),

  platformDoor({
    door: 'GET /api/platform/organizations/:organizationId',
    admitted: asSuperAdmin,
    arrange: async ({ tenants }) => ({ own: { tenantId: tenants.stranger.tenantId } }),
    request: ({ tenantId }) => ({ path: `/api/platform/organizations/${tenantId}` }),
  }),

  (() => {
    let email = '';
    return platformDoor({
      door: 'POST /api/platform/organizations/:organizationId/invitations',
      admitted: asSuperAdmin,
      arrange: async ({ tenants }) => {
        email = `${unique('admin')}@globex.example`;
        return { own: { tenantId: tenants.stranger.tenantId } };
      },
      request: ({ tenantId }) => ({
        path: `/api/platform/organizations/${tenantId}/invitations`,
        body: { email, organizationRole: 'admin' },
      }),
    });
  })(),

  platformDoor({
    door: 'GET /api/platform/organizations/:organizationId/invitations/:invitationId/link',
    admitted: asSuperAdmin,
    arrange: invitationsOf,
    request: ({ tenantId, invitationId }) => ({
      path: `/api/platform/organizations/${tenantId}/invitations/${invitationId}/link`,
    }),
  }),

  platformDoor({
    door: 'DELETE /api/platform/organizations/:organizationId/invitations/:invitationId',
    admitted: asSuperAdmin,
    arrange: invitationsOf,
    request: ({ tenantId, invitationId }) => ({
      path: `/api/platform/organizations/${tenantId}/invitations/${invitationId}`,
    }),
  }),

  // A password link for a member of A, named under A; the stranger, a member of B, named under A.
  platformDoor({
    door: 'POST /api/platform/organizations/:organizationId/members/:memberId/password-link',
    admitted: asSuperAdmin,
    arrange: async ({ tenants: { developer, teammate, stranger } }) => ({
      own: { tenantId: developer.tenantId, memberId: teammate.memberId },
      crossed: [{ tenantId: developer.tenantId, memberId: stranger.memberId }],
    }),
    request: ({ tenantId, memberId }) => ({
      path: `/api/platform/organizations/${tenantId}/members/${memberId}/password-link`,
    }),
  }),

  // The built-in blocks of the Prompt Studio: the platform's, naming no organization.
  platformDoor({
    door: 'GET /api/platform/prompt-blocks',
    admitted: asSuperAdmin,
    arrange: async () => ({ own: {} }),
    request: () => ({ path: '/api/platform/prompt-blocks' }),
  }),

  (() => {
    let id = '';
    return platformDoor({
      door: 'POST /api/platform/prompt-blocks',
      admitted: asSuperAdmin,
      arrange: async () => {
        id = unique('audit');
        return { own: {} };
      },
      request: () => ({
        path: '/api/platform/prompt-blocks',
        body: { id, name: id, description: 'An audit block.', actors: ['triage'], text: 'Audit.' },
      }),
    });
  })(),

  platformDoor({
    door: 'PATCH /api/platform/prompt-blocks/:id',
    admitted: asSuperAdmin,
    arrange: async (world) => ({ own: { id: await builtinBlockOf(world) } }),
    request: ({ id }) => ({
      path: `/api/platform/prompt-blocks/${id}`,
      body: { text: `Changed ${unique('text')}.` },
    }),
  }),

  platformDoor({
    door: 'DELETE /api/platform/prompt-blocks/:id',
    admitted: asSuperAdmin,
    arrange: async (world) => ({ own: { id: await builtinBlockOf(world) } }),
    request: ({ id }) => ({ path: `/api/platform/prompt-blocks/${id}` }),
  }),

  (() => {
    let email = '';
    return platformDoor({
      door: 'POST /api/platform/super-admins',
      admitted: asPlatform,
      refused: [asSuperAdmin],
      arrange: async () => {
        email = `${unique('root')}@platform.example`;
        return { own: {} };
      },
      request: () => ({ path: '/api/platform/super-admins', body: { email, name: 'Root' } }),
    });
  })(),

  platformDoor({
    door: 'POST /api/platform/super-admins/:id/password-link',
    admitted: asPlatform,
    refused: [asSuperAdmin],
    arrange: async (world) => ({ own: { id: (await madeSuperAdmin(world)).superAdmin.id } }),
    request: ({ id }) => ({ path: `/api/platform/super-admins/${id}/password-link` }),
  }),
]);
