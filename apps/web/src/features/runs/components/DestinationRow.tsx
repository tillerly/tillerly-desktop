import type { Destination } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import { useTranslation } from 'react-i18next';
import { count, dateTime } from '@tillerly/ui/lib/format/format';
import { TableCell, TableRow } from '@tillerly/ui/atoms/table';
import { NUMERIC_COLUMN } from '@tillerly/ui/molecules/numeric-column';
import { DESTINATION_REFUSAL, destinationText } from '../run-sandbox';

// Why a destination was refused, in the destructive tone; nothing for one reached.
const RefusalOf = ({ destination }: { destination: Destination }) => {
  const { t } = useTranslation('runs');
  if (destination.refused === null) {
    return null;
  }
  return <span className="text-destructive">{t(DESTINATION_REFUSAL[destination.refused])}</span>;
};

// A host and a port a session's commands asked for — when last, and why it was refused, if it was,
// under it — and how many times: two columns, so the row fits the detail pane (the design's
// "host · count · state").
export const DestinationRow = ({ destination }: { destination: Destination }) => {
  const { t } = useTranslation('runs');
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-xs break-all">{destinationText(destination)}</span>
          <span className="text-xs text-muted-foreground">
            {t('sandbox.last', { at: dateTime(destination.lastAt) })}
          </span>
          <RefusalOf destination={destination} />
        </span>
      </TableCell>
      <TableCell className={NUMERIC_COLUMN}>{count(destination.connections)}</TableCell>
    </TableRow>
  );
};
