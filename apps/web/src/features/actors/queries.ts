import { useQuery } from '@tanstack/react-query';
import type { WriteEffect } from '@/lib/query/effects';
import { useWrite } from '@/lib/query/use-write';
import { listActors, updateActorConfiguration, updateResolverSlots } from './api';
import { actorKeys } from '@/lib/query/keys/actors';

// The actors' server state: their list, and the writes of the member's tickets at once and of the
// organization's limit, after which the sessions, the tickets and the alerts are read again.
//
// Changed only on Settings: read on mount and after a write.
export const useActors = () => useQuery({ queryKey: actorKeys.list, queryFn: listActors });

// Fewer resolvers make the sessions and the tickets of the ones turned off wait, with their reason:
// the sessions, the slots, the open human actions and the alerts are read again.
const RESOLVERS_CHANGE: readonly WriteEffect[] = ['session', 'humanAction'];

export const useUpdateActor = () => useWrite(updateActorConfiguration, RESOLVERS_CHANGE);

export const useUpdateResolverSlots = () => useWrite(updateResolverSlots, RESOLVERS_CHANGE);
