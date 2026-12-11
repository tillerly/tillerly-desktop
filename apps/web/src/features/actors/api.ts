import type {
  UpdateActorConfigurationBody,
  UpdateResolverSlotsBody,
  ActorView,
} from '@tillerly/contracts/actors/actors.types';
import { http } from '@/lib/http/client';

export const listActors = () => http.get<ActorView[]>('/actors');

// The organization's limit (an admin's, D72).
export const updateActorConfiguration = ({
  id,
  body,
}: {
  id: string;
  body: UpdateActorConfigurationBody;
}) => http.patch<ActorView>(`/actors/${id}/configuration`, body);

// The member's own resolvers (D58).
export const updateResolverSlots = ({ id, body }: { id: string; body: UpdateResolverSlotsBody }) =>
  http.put<ActorView>(`/actors/${id}/slots`, body);
