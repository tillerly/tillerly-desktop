import { useTranslation } from 'react-i18next';
import { groupsOf } from '../connector-groups';
import { GROUP_LABEL } from '../labels';
import { ConnectorRow } from './ConnectorRow';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

interface ConnectorListProps {
  connectors: readonly ConnectorView[];
  // The connector shown in the detail pane.
  selectedId: string | null;
  onChoose: () => void;
}

// Every connector in its group — Tickets, Code host, CI, Logs, Documentation, Other —, each a
// row with its state; under them, what a credential that stopped working does.
export const ConnectorList = ({ connectors, selectedId, onChoose }: ConnectorListProps) => {
  const { t } = useTranslation('connectors');
  return (
    <div className="@container flex flex-col gap-6">
      {groupsOf(connectors).map(({ group, connectors: ofGroup }) => (
        <section key={group} aria-label={t(GROUP_LABEL[group])} className="flex flex-col gap-1">
          <h2 className="px-3 text-xs text-text-3">{t(GROUP_LABEL[group])}</h2>
          <ul className="flex flex-col border-t border-row-border pt-1">
            {ofGroup.map((connector) => (
              <ConnectorRow
                key={connector.id}
                connector={connector}
                selected={connector.id === selectedId}
                onChoose={onChoose}
              />
            ))}
          </ul>
        </section>
      ))}
      <p className="px-3 text-xs text-text-3">{t('page.footnote')}</p>
    </div>
  );
};
