import { useQuery } from '@tanstack/react-query';
import { deliveryKeys } from '@/features/delivery';
import { overviewKeys } from '@/features/overview';
import { runKeys } from '@/features/runs';
import { useWrite } from '@/lib/query/use-write';
import { listActors, updateActorConfiguration, updateResolverSlots } from './api';
import { actorKeys } from './keys';

// The actors' server state: their list, and the writes of the member's tickets at once and of the
// organization's limit, after which the sessions, the tickets and the alerts are read again.
//
// Changed only on Settings: read on mount and after a write.
export const useActors = () => useQuery({ queryKey: actorKeys.list, queryFn: listActors });

// Fewer resolvers make the sessions and the tickets of the ones turned off wait, with their reason:
// the sessions, the tickets and the alerts are read again.
const resolversChange = () => [actorKeys.all, runKeys.all, deliveryKeys.all, overviewKeys.all];

export const useUpdateActor = () => useWrite(updateActorConfiguration, resolversChange());

export const useUpdateResolverSlots = () => useWrite(updateResolverSlots, resolversChange());
