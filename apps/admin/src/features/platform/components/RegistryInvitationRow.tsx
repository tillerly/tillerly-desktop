import type { ComponentType } from 'react';
import { InvitationCells } from '@/features/invitations';
import { TableRow } from '@tillerly/ui/atoms/table';
import { RowActionsCell } from '@tillerly/ui/molecules/RowActionsCell';
import { invitationMakerOf, type InvitationMaker } from '../registry';
import {
  PlatformInvitationActions,
  type InvitationActionsOfProps,
} from './PlatformInvitationActions';

const NOTHING: ComponentType<InvitationActionsOfProps> = () => null;

// What the panel does with an open invitation, by who made it: the platform's own it copies
// and revokes; a member's is the organization's admins' to handle.
const ACTIONS_OF: Record<InvitationMaker, ComponentType<InvitationActionsOfProps>> = {
  platform: PlatformInvitationActions,
  member: NOTHING,
};

// An open invitation of the organization: whom, into what, by whom — "A super admin" for the
// platform's —, until when, and what the panel may do with it.
export const RegistryInvitationRow = ({ organizationId, invitation }: InvitationActionsOfProps) => {
  const Actions = ACTIONS_OF[invitationMakerOf(invitation)];
  return (
    <TableRow>
      <InvitationCells invitation={invitation} />
      <RowActionsCell className="whitespace-nowrap">
        <Actions organizationId={organizationId} invitation={invitation} />
      </RowActionsCell>
    </TableRow>
  );
};
