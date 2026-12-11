import type { PlatformTeamView } from '@tillerly/contracts/platform/platform.types';
import { TableCell, TableRow } from '@tillerly/ui/atoms/table';
import { NUMERIC_COLUMN } from '@tillerly/ui/molecules/numeric-column';
import { count } from '@tillerly/ui/lib/format/format';

// A team of the organization, as the platform sees it: its name and how many members it has.
export const TeamRow = ({ team }: { team: PlatformTeamView }) => (
  <TableRow>
    <TableCell className="font-medium">{team.name}</TableCell>
    <TableCell className={NUMERIC_COLUMN}>{count(team.members)}</TableCell>
  </TableRow>
);
