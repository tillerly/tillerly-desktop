import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { useKeyedEdits, type KeyedEditing } from '@/lib/form/use-edits';
import { useLeaveGuard } from '@/lib/form/use-leave-guard';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { isUnlisted, listedOf } from '@/lib/pages/selection';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { LeaveChangesDialog } from '@tillerly/ui/molecules/LeaveChangesDialog';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { Page } from '@tillerly/ui/templates/Page';
import { AddConnectorMenu } from './components/AddConnectorMenu';
import { ConnectorDetail } from './components/ConnectorDetail';
import { ConnectorList } from './components/ConnectorList';
import { connectorEditsChanged, type ConnectorFormValues } from './connector-form';
import { firstConnectorOf } from './connector-groups';
import { CONNECTORS_PATH } from '@/lib/pages/paths/connectors';
import { useConnectors } from './queries';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The sizes the member gave the panes of Connectors, kept in the browser (D143).
const PANES_ID = 'connectors';

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('connectors');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('detail.open')}
    </Button>
  );
};

interface DetailProps {
  connector: ConnectorView | null;
  editing: KeyedEditing<ConnectorFormValues>;
}

// The detail pane: the connector chosen, else what an empty list says. Keyed by the connector, so
// another chosen starts a detail of its own: a refusal of the one before (its save, its test) is
// never said on the next one's panel.
const Detail = ({ connector, editing }: DetailProps) => {
  const { t } = useTranslation('connectors');
  if (connector === null) {
    return <EmptyState>{t('detail.empty')}</EmptyState>;
  }
  return <ConnectorDetail key={connector.id} connector={connector} editing={editing} />;
};

// Settings › Connectors (/settings/connectors/:id): every connector in its group with its
// state in the main pane, Add a connector in the header; the connector chosen — the URL's, else the
// first that blocks runs, else the first — configured in the detail pane beside it, a sheet on a
// narrow window. What the member changed is held here, so a sheet closed keeps it; leaving it
// unsaved asks first.
export const ConnectorsPage = ({ id }: { id: string | null }) => {
  const { t } = useTranslation('connectors');
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const connectors = useConnectors();
  const selected = listedOf(id, connectors.data) ?? firstConnectorOf(connectors.data);
  const editing = useKeyedEdits<ConnectorFormValues>(selected?.id ?? null);
  const leaving = useLeaveGuard(connectorEditsChanged(selected, editing.edits));
  // Choosing a row opens its sheet on a narrow window only: a wide one made narrow later opens it
  // from Details.
  const choose = () => setDetailsOpen(!wide);
  if (isUnlisted(id, connectors.data)) {
    return <Navigate to={inShownTenant(CONNECTORS_PATH)} replace />;
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPanes
        id={PANES_ID}
        wide={wide}
        label={t('detail.label')}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        detail={
          // What a failed read says is padded as the connector's detail is; the detail pads itself,
          // its footer at the bottom of the pane.
          <div className="h-full *:data-[slot=field-error]:p-6">
            <Async query={connectors}>
              {() => <Detail connector={selected} editing={editing} />}
            </Async>
          </div>
        }
        main={
          <div className="h-full overflow-y-auto">
            <Page
              title={t('page.title')}
              description={t('page.description')}
              actions={
                <>
                  <AddConnectorMenu connectors={connectors.data} />
                  {!wide && <DetailsButton onOpen={() => setDetailsOpen(true)} />}
                </>
              }
            >
              <Async query={connectors}>
                {(list) => (
                  <ConnectorList
                    connectors={list}
                    selectedId={selected?.id ?? null}
                    onChoose={choose}
                  />
                )}
              </Async>
            </Page>
          </div>
        }
      />
      <LeaveChangesDialog
        asking={leaving.asking}
        words={{
          title: t('leave.title', { name: selected?.name ?? '' }),
          description: t('leave.description'),
          confirmLabel: t('leave.confirm'),
          keepLabel: t('leave.keep'),
        }}
        onStay={leaving.stay}
        onLeave={() => {
          editing.reset();
          leaving.leave();
        }}
      />
    </div>
  );
};
