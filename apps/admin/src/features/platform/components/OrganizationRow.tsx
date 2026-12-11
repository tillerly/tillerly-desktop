import type { PlatformOrganizationSummary } from '@tillerly/contracts/platform/platform.types';
import { Link } from 'react-router';
import { TableCell, TableRow } from '@tillerly/ui/atoms/table';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { NUMERIC_COLUMN } from '@tillerly/ui/molecules/numeric-column';
import { count, date } from '@tillerly/ui/lib/format/format';
import { organizationPath } from '../paths';

// One organization of the platform: its name, which opens its registry, its people, teams and open
// invitations counted, and when it was made.
export const OrganizationRow = ({
  organization,
}: {
  organization: PlatformOrganizationSummary;
}) => (
  <TableRow>
    <TableCell className="whitespace-normal">
      <Link to={organizationPath(organization.id)} className={linkClassName}>
        {organization.name}
      </Link>
    </TableCell>
    <TableCell className={NUMERIC_COLUMN}>{count(organization.admins)}</TableCell>
    <TableCell className={NUMERIC_COLUMN}>{count(organization.members)}</TableCell>
    <TableCell className={NUMERIC_COLUMN}>{count(organization.teams)}</TableCell>
    <TableCell className={NUMERIC_COLUMN}>{count(organization.openInvitations)}</TableCell>
    <TableCell className="text-muted-foreground">{date(organization.createdAt)}</TableCell>
  </TableRow>
);
