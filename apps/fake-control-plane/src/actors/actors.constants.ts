import type { ActorSlots, ActorType } from '@tillerly/contracts/actors/actors.types';
import { ACME_IDS, ROBIN_IN_ACME } from '../world/world.constants';
import type { FakeActor } from './actors.interface';

// The four actors of every tenant of the example, in the words of their definitions (D104); the
// resolvers allowed three at once.
// How many tickets a member's own resolvers work at once when they set none (D58).
export const DEFAULT_RESOLVER_SLOTS = 1;

export const EXAMPLE_ACTORS: readonly FakeActor[] = [
  {
    id: ACME_IDS.triageActor,
    type: 'triage',
    name: 'Triage',
    description:
      'Reads the errors of a project in its logs and files a bug on its ticket tracker for each new one, with the root cause and a proposed fix.',
    instances: 1,
  },
  {
    id: ACME_IDS.resolverActor,
    type: 'resolver',
    name: 'Resolver',
    description:
      'Implements a ticket started from the Builder on a fix/ or feat/ branch and pushes it; then follows the review comments of its pull request.',
    instances: 3,
  },
  {
    id: ACME_IDS.plannerActor,
    type: 'planner',
    name: 'Planner',
    description:
      'Grills a plan with you against the documentation and the code of the repositories you pick, and drafts its tickets, ADRs and domain terms.',
    instances: 1,
  },
  {
    id: ACME_IDS.publisherActor,
    type: 'publisher',
    name: 'Publisher',
    description:
      'Publishes the drafts of a plan: the epic and the tickets with their blocking links on the ticket tracker, the ADRs and the domain terms in the documentation.',
    instances: 1,
  },
];

// The example person's own resolvers work two tickets at once.
export const EXAMPLE_RESOLVER_SLOTS: ReadonlyMap<string, number> = new Map([[ROBIN_IN_ACME.id, 2]]);

// How each actor's slots are counted (ActorSlots of the definitions): the resolvers one per instance,
// as many as the member set (D58); the others one.
export const ACTOR_SLOTS: Record<ActorType, ActorSlots> = {
  triage: 'one',
  resolver: 'per_instance',
  planner: 'one',
  publisher: 'one',
};

// An actor the tenant has not (ActorNotFound, 404).
export const ACTOR_NOT_FOUND = 'ACTOR_NOT_FOUND';
