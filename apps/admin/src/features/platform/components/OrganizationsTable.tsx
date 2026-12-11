import type { PlatformOrganizationSummary } from '@tillerly/contracts/platform/platform.types';
import { useTranslation } from 'react-i18next';
import { Table, TableBody } from '@tillerly/ui/atoms/table';
import { ColumnHeads } from '@tillerly/ui/organisms/ColumnHeads';
import { ORGANIZATION_COLUMNS } from '../labels';
import { OrganizationRow } from './OrganizationRow';

// The organizations of the platform, in the order the API answers them.
export const OrganizationsTable = ({
  organizations,
}: {
  organizations: readonly PlatformOrganizationSummary[];
}) => {
  const { t } = useTranslation('platform');
  return (
    <Table>
      <ColumnHeads columns={ORGANIZATION_COLUMNS} labelOf={(label) => t(label)} />
      <TableBody>
        {organizations.map((organization) => (
          <OrganizationRow key={organization.id} organization={organization} />
        ))}
      </TableBody>
    </Table>
  );
};
