import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { InvitationActions } from '@/features/invitations';
import { useCopyPlatformInvitationLink, useRevokePlatformInvitation } from '../queries';

// The actions of an invitation the platform made (D114), in an organization's registry: its link
// copied again and its revocation, the invitations feature's `InvitationActions` over the
// platform's routes.
export interface InvitationActionsOfProps {
  organizationId: string;
  invitation: InvitationView;
}

// An invitation the platform made (D114): its link copied again and its revocation, asked first, as
// on Settings › Teams — through the platform's routes. The row owns both writes.
export const PlatformInvitationActions = ({
  organizationId,
  invitation,
}: InvitationActionsOfProps) => {
  const copy = useCopyPlatformInvitationLink(organizationId);
  const revoke = useRevokePlatformInvitation(organizationId);
  return <InvitationActions invitation={invitation} copy={copy} revoke={revoke} />;
};
