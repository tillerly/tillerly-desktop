import { Injectable } from '@nestjs/common';
import { ACTOR_SLOTS } from '../../actors/actor-definitions.constants';
import type { ActorSlots } from '../../actors/actors.types';
import type { ReassignSlots, RunSlotFacts, SlotFacts } from '../reassign.interface';

// Where a queued session goes once it moves, by the slots its actor fills (ACTOR_SLOTS): a
// resolver's — a slot per instance — to the resolver its ticket was given when its ticket moves with
// it, else to the next least busy one; an actor of one slot keeps it: a plan's turn, whose slot is a
// place per plan rather than a resolver, and a triage, on no plan's work.
const RUN_SLOT: Record<ActorSlots, (facts: RunSlotFacts) => number> = {
  per_instance: ({ run, keys, next }) => (run.ticketKey && keys.get(run.ticketKey)) || next(),
  one: ({ run }) => run.slot,
};

// The new owner's resolvers the work goes to: each resolvers' ticket the next least busy one, and its
// human actions and sessions with it; the key of an open human action of no moving ticket (its
// ticket merged) the next one, so that a resolver's action is on a resolver the new owner has — the
// others have no resolver, and take none.
@Injectable()
export class ReassignSlotsUtils {
  slotsOf({ tickets, actions, runs, picks }: SlotFacts): ReassignSlots {
    const free = [...picks];
    const next = (): number => free.shift() ?? 1;
    const byTicket = new Map(tickets.map((ticket) => [ticket.id, next()]));
    const ticketKeys = new Map(tickets.map((ticket) => [ticket.key, byTicket.get(ticket.id) ?? 1]));
    const actionKeys = new Set(
      actions.flatMap(({ ticketKey }) =>
        ticketKey && !ticketKeys.has(ticketKey) ? [ticketKey] : [],
      ),
    );
    const keys = new Map([
      ...ticketKeys,
      ...[...actionKeys].map((key): [string, number] => [key, next()]),
    ]);
    return {
      tickets: byTicket,
      keys,
      runs: new Map(
        runs
          .filter((run) => run.status === 'queued')
          .map((run) => [run.id, RUN_SLOT[ACTOR_SLOTS[run.actorType]]({ run, keys, next })]),
      ),
    };
  }
}
