import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { useTranslation } from 'react-i18next';
import { INVITATION_COLUMNS } from '@/features/invitations';
import { Table, TableBody } from '@tillerly/ui/atoms/table';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ColumnHeads } from '@tillerly/ui/organisms/ColumnHeads';
import { RegistryInvitationRow } from './RegistryInvitationRow';

interface RegistryInvitationsProps {
  organizationId: string;
  invitations: readonly InvitationView[];
}

// The organization's open invitations, whoever made them (D114), in the columns of Settings › Teams.
export const RegistryInvitations = ({ organizationId, invitations }: RegistryInvitationsProps) => {
  const { t } = useTranslation('invitations');
  if (invitations.length === 0) {
    return <EmptyState>{t('invitations.empty')}</EmptyState>;
  }
  return (
    <Table>
      <ColumnHeads columns={INVITATION_COLUMNS} labelOf={(label) => t(label)} />
      <TableBody>
        {invitations.map((invitation) => (
          <RegistryInvitationRow
            key={invitation.id}
            organizationId={organizationId}
            invitation={invitation}
          />
        ))}
      </TableBody>
    </Table>
  );
};
