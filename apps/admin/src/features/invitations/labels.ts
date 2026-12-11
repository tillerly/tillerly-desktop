import type { GroupKey } from '@/lib/i18n/keys';
import type { Column } from '@tillerly/ui/organisms/columns';

// The columns of a registry's open invitations, in order; RegistryInvitationRow renders its cells in
// the same, its actions last.
export const INVITATION_COLUMNS: readonly Column<GroupKey<'invitations', 'columns'>>[] = [
  { label: 'columns.email' },
  { label: 'columns.into' },
  { label: 'columns.invitedBy' },
  { label: 'columns.expires' },
  { label: 'columns.actions', srOnly: true },
];
