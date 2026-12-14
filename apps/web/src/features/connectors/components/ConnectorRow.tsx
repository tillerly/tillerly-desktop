import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { connectorStateOf, STATE_GLYPH, stateValuesOf } from '../connector-state';
import { useHarnessAccount } from '../harness-account';
import { STATE_LABEL } from '../labels';
import { connectorPath } from '@/lib/pages/paths/connectors';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface ConnectorRowProps {
  connector: ConnectorView;
  selected: boolean;
  // The row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// One connector: its name and what it is for, its state with its glyph; a link that shows it
// in the detail pane, the one shown marked.
export const ConnectorRow = ({ connector, selected, onChoose }: ConnectorRowProps) => {
  const { t } = useTranslation('connectors');
  const account = useHarnessAccount();
  const state = connectorStateOf(connector);
  return (
    <li>
      <Link
        to={inShownTenant(connectorPath(connector.id))}
        onClick={onChoose}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'grid grid-cols-1 gap-x-4 gap-y-1 rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none @xl:grid-cols-[minmax(0,1fr)_14rem] @xl:items-center',
          selected && SELECTED_ROW,
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{connector.name}</span>
          <span className="line-clamp-1 text-xs text-text-3">{connector.description}</span>
        </span>
        <span className="flex items-center gap-2">
          <StatusGlyph state={STATE_GLYPH[state.kind]} />
          <span className="truncate">
            {t(STATE_LABEL[state.kind], stateValuesOf(state, account))}
          </span>
        </span>
      </Link>
    </li>
  );
};
