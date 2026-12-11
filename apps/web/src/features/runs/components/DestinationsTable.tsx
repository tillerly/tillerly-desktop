import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { Table, TableBody } from '@tillerly/ui/atoms/table';
import { ColumnHeads } from '@tillerly/ui/organisms/ColumnHeads';
import {
  DESTINATION_COLUMNS,
  DESTINATIONS_TOGGLE,
  destinationsMessageOf,
  refusedCount,
} from '../run-sandbox';
import type { RunsKey } from '../labels';
import { DestinationRow } from './DestinationRow';
import type { RunSandboxView } from '@tillerly/contracts/runs/views/views.types';

// The destinations of a session's commands, the refused first, behind a button that says what it
// does — open by itself when one was refused; in their place, why there are none.
export const DestinationsTable = ({ sandbox }: { sandbox: RunSandboxView }) => {
  const message = destinationsMessageOf(sandbox);
  if (message !== null) {
    return <DestinationsMessage message={message} />;
  }
  return <Destinations sandbox={sandbox} />;
};

const DestinationsMessage = ({ message }: { message: RunsKey }) => {
  const { t } = useTranslation('runs');
  return <p className="text-sm text-muted-foreground">{t(message)}</p>;
};

const Destinations = ({ sandbox }: { sandbox: RunSandboxView }) => {
  const { t } = useTranslation('runs');
  const [open, setOpen] = useState(refusedCount(sandbox) > 0);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="link" size="xs" className="px-0">
          {t(DESTINATIONS_TOGGLE[open ? 'open' : 'closed'], {
            count: sandbox.destinations.length,
          })}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Table>
          <ColumnHeads columns={DESTINATION_COLUMNS} labelOf={(label) => t(label)} />
          <TableBody>
            {sandbox.destinations.map((destination) => (
              <DestinationRow
                key={`${destination.host}:${destination.port}`}
                destination={destination}
              />
            ))}
          </TableBody>
        </Table>
      </CollapsibleContent>
    </Collapsible>
  );
};
