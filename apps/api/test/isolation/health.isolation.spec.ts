import { ownDoor, proveDoors, type Party, type World } from './door-proofs';
import { Caller } from './tenants';

// Whether the service answers (D125): reached by anyone, before any sign-in and through the proxy as
// a check from outside reaches it, it answers nothing of any organization's — neither A's nor B's —
// and writes nothing.

const PARTIES: readonly Party[] = ['developer', 'teammate', 'stranger'];

// Nobody signed in, from outside.
const anonymousOf = ({ app }: World): Promise<Caller> =>
  Promise.resolve(new Caller(app, { cookie: '' }).throughProxy());

// Every party's ids: its organization, member, user and team.
const everyonesOf = ({ tenants }: World): string[] =>
  PARTIES.flatMap((party) => {
    const { tenantId, memberId, userId, teamId } = tenants[party];
    return [tenantId, memberId, userId, teamId];
  });

proveDoors('health', [
  ownDoor({
    door: 'GET /api/health',
    caller: anonymousOf,
    arrange: (world) => Promise.resolve({ own: ['"status":"ok"'], others: everyonesOf(world) }),
    request: () => ({ path: '/api/health' }),
  }),
]);
