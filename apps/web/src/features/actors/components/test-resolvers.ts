import type {
  UpdateActorConfigurationBody,
  UpdateResolverSlotsBody,
  ActorView,
} from '@tillerly/contracts/actors/actors.types';
import { http, HttpResponse } from 'msw';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';

// The resolver the actors' rows are tested on, and the API mocked to record what each of its routes
// is sent: the member's tickets at once and the organization's limit.
//
// The organization allows 3; the member works 2 at once.
export const RESOLVER: ActorView = {
  id: 'actor-resolver',
  type: 'resolver',
  name: 'Resolver',
  description: 'Fixes the tickets it is given.',
  instances: 3,
  slots: 2,
};

const TRIAGE: ActorView = {
  id: 'actor-triage',
  type: 'triage',
  name: 'Triage',
  description: 'Fixes the tickets it is given.',
  instances: 1,
  slots: 1,
};

// The actors as the API answers them, and what each route of the resolver was sent.
export const resolverWrites = () => {
  const slots: UpdateResolverSlotsBody[] = [];
  const limits: UpdateActorConfigurationBody[] = [];
  server.use(
    get('/actors', [TRIAGE, RESOLVER]),
    http.put(apiUrl('/actors/actor-resolver/slots'), async ({ request }) => {
      slots.push((await request.json()) as UpdateResolverSlotsBody);
      return HttpResponse.json(RESOLVER);
    }),
    http.patch(apiUrl('/actors/actor-resolver/configuration'), async ({ request }) => {
      limits.push((await request.json()) as UpdateActorConfigurationBody);
      return HttpResponse.json(RESOLVER);
    }),
  );
  return { slots, limits };
};
