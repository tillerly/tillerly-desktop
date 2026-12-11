import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { TableCell } from '@tillerly/ui/atoms/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@tillerly/ui/atoms/tooltip';
import { dateTime, relative } from '@tillerly/ui/lib/format/format';
import { intoOf } from '../invitation-into';
import { inviterOf } from '../inviter';

// What an open invitation is, in the cells of INVITATION_COLUMNS but the last: whom, into what, by
// whom, until when, as a registry lists them.
export const InvitationCells = ({ invitation }: { invitation: InvitationView }) => (
  <>
    <TableCell className="font-medium">{invitation.email}</TableCell>
    <TableCell>{intoOf(invitation)}</TableCell>
    <TableCell className="text-muted-foreground">{inviterOf(invitation)}</TableCell>
    <TableCell className="whitespace-nowrap">
      <Tooltip>
        <TooltipTrigger asChild>
          <span>{relative(invitation.expiresAt)}</span>
        </TooltipTrigger>
        <TooltipContent>{dateTime(invitation.expiresAt)}</TooltipContent>
      </Tooltip>
    </TableCell>
  </>
);
