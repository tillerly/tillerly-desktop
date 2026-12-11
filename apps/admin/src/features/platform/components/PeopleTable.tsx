import type { PlatformPersonView } from '@tillerly/contracts/platform/platform.types';
import { useTranslation } from 'react-i18next';
import { Table, TableBody } from '@tillerly/ui/atoms/table';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ColumnHeads } from '@tillerly/ui/organisms/ColumnHeads';
import { PERSON_COLUMNS } from '../labels';
import { PersonRow } from './PersonRow';

interface PeopleTableProps {
  organizationId: string;
  people: readonly PlatformPersonView[];
}

// The organization's people, in the order the API answers them; a new organization has none until
// its first admin joins.
export const PeopleTable = ({ organizationId, people }: PeopleTableProps) => {
  const { t } = useTranslation('platform');
  if (people.length === 0) {
    return <EmptyState>{t('registry.people.empty')}</EmptyState>;
  }
  return (
    <Table>
      <ColumnHeads columns={PERSON_COLUMNS} labelOf={(label) => t(label)} />
      <TableBody>
        {people.map((person) => (
          <PersonRow key={person.id} organizationId={organizationId} person={person} />
        ))}
      </TableBody>
    </Table>
  );
};
