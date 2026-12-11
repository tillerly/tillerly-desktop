import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { arrangeTenants, invitedSchema, joinOf, type Tenants } from '../isolation/tenants';

// Conflicts between transactions (D122): people of one organization joining at the
// same instant, on the service as main.ts starts it. Every transaction is Serializable, and the joins
// of one organization read and write overlapping rows — its invitations, its members, its team's —,
// so PostgreSQL refuses some of them for a conflict, which would answer 500. Each must succeed: run
// again after a pause, until it does.

let app: IsolationApp;
let tenants: Tenants;

beforeAll(async () => {
  app = await startIsolationApp();
  tenants = await arrangeTenants(app);
}, 60_000);

afterAll(async () => {
  await app.close();
});

// How many people join at once: four times the load tests' six.
const JOINING = 24;

describe('People of one organization joining at once (D122), on the service started whole', () => {
  test(`Given ${JOINING} invitations to one team, when every person joins at the same instant, then every join succeeds`, async () => {
    // given
    const { developer } = tenants;
    const people = Array.from({ length: JOINING }, (_, index) => `joining-${index}@acme.example`);
    const links: string[] = [];
    for (const email of people) {
      const { url } = await developer.caller.read(
        invitedSchema,
        'POST /api/tenants/:tenantId/invitations',
        '/api/tenants/:tenantId/invitations',
        { email, organizationRole: 'member', teamId: developer.teamId, teamRole: 'member' },
      );
      links.push(url);
    }

    // when
    const answers = await Promise.all(
      links.map((url, index) => joinOf(app, url, `Joining ${index}`)),
    );

    // then
    expect(
      answers.map(({ status, body }) => ({ status, body: status === 200 ? null : body })),
    ).toEqual(people.map(() => ({ status: 200, body: null })));
  }, 60_000);
});
