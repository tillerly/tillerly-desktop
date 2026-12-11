import { SetMetadata } from '@nestjs/common';
import { ACCESS_LEVEL } from './members.constants';
import type { AccessLevel } from './members.types';

// A route of the organization's people — its teams, its members, its invitations — or of its
// settings — its actors —, which a member of no team may call: an admin brings people in and sets the
// organization up before anyone is in a team (D51). Every other route of the dashboard needs a team.
export const WithoutTeam = () => SetMetadata<string, AccessLevel>(ACCESS_LEVEL, 'member');
