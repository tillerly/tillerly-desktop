import type { PlatformTeamView } from '@tillerly/contracts/platform/platform.types';
import { useTranslation } from 'react-i18next';
import { Table, TableBody } from '@tillerly/ui/atoms/table';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ColumnHeads } from '@tillerly/ui/organisms/ColumnHeads';
import { TEAM_COLUMNS } from '../labels';
import { TeamRow } from './TeamRow';

// The organization's teams with their member counts; its admins make them (D50), never the panel.
export const TeamsTable = ({ teams }: { teams: readonly PlatformTeamView[] }) => {
  const { t } = useTranslation('platform');
  if (teams.length === 0) {
    return <EmptyState>{t('registry.teams.empty')}</EmptyState>;
  }
  return (
    <Table>
      <ColumnHeads columns={TEAM_COLUMNS} labelOf={(label) => t(label)} />
      <TableBody>
        {teams.map((team) => (
          <TeamRow key={team.id} team={team} />
        ))}
      </TableBody>
    </Table>
  );
};
